import { sha256Hex } from '@workampo/server/crypto/sha256-hex'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { fits } from '#domain/_shared/platform-setting/platform-setting'
import { isNameTaken } from '#domain/companies/units/unit-name/unit-name'
import {
  parseViewName,
  type ViewState,
  type ViewTable,
} from '#domain/companies/views/saved-view/saved-view'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { viewRepo } from '../../_repo/view.d1.repo'
import { CompaniesError } from '../../errors'
import { viewsLimit } from '../views.limit'
import { type Company, ownerOf } from '../views.owner'

// A new view of the caller in a table. Idempotent by (company, key) for the person who sent it (ADR-0056): a retry gets
// the view the key saved, even one changed since; another body, or somebody else's key, is a conflict.
export async function createView(
  env: GlobalDbEnv,
  {
    company,
    limit,
    userId,
    idempotencyKey,
    input,
  }: {
    company: Company
    limit: ChangeLimit
    userId: string
    idempotencyKey: string
    input: { table: ViewTable; name: string; state: ViewState }
  },
) {
  const { tenantId, shardId, memberId } = company
  const parsed = parseViewName(input.name)
  if (!parsed.ok) throw new CompaniesError('companies.invalid_request')
  const name = parsed.value
  const { table, state } = input
  const bodyHash = await sha256Hex(JSON.stringify([memberId, table, name, state]))
  const repo = await viewRepo(env, shardId)
  const owner = ownerOf(company)
  const replay = async () => {
    const saved = await repo.savedWith(tenantId, idempotencyKey)
    if (saved && saved.bodyHash !== bodyHash)
      throw new CompaniesError('companies.idempotency_mismatch')

    return saved?.view
  }

  const before = await replay()
  if (before) return before
  const cap = await viewsLimit(env, { company, userId })
  const refusal = async () => {
    const { items } = await repo.list(owner, table)
    if (isNameTaken(name, { siblings: items })) return 'companies.view_name_taken'

    return fits({ used: items.length, max: cap }) ? undefined : 'companies.too_many_views'
  }
  // The same request sent twice at once finds its own name taken: before any refusal the key is read again.
  const twinOr = async (code: CompaniesError['code']) => {
    const twin = await replay()
    if (twin) return twin

    throw new CompaniesError(code)
  }
  const refused = await refusal()
  if (refused) return twinOr(refused)
  await countChange(env, { tenantId, area: 'views', limit })

  const at = new Date().toISOString()
  const request = { idempotencyKey, bodyHash }
  const created = await repo.create(owner, { table, name, state, cap, at, request })
  if (created) return created
  // The same request sent twice at once lost to itself, another one took the name or the last place, or the
  // caller left the company meanwhile.
  return twinOr((await refusal()) ?? 'companies.not_found')
}
