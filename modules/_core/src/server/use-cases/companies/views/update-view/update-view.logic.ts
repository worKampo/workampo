import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isNameTaken } from '#domain/companies/units/unit-name/unit-name'
import { parseViewName, type ViewState } from '#domain/companies/views/saved-view/saved-view'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { viewRepo } from '../../_repo/view.d1.repo'
import { CompaniesError } from '../../errors'
import { type Company, ownerOf } from '../views.owner'

// The new name of a view of the caller, what it keeps now, or both. The last write wins.
export async function updateView(
  env: GlobalDbEnv,
  {
    company,
    limit,
    id,
    input,
  }: {
    company: Company
    limit: ChangeLimit
    id: string
    input: { name?: string | undefined; state?: ViewState | undefined }
  },
) {
  const parsed = input.name === undefined ? undefined : parseViewName(input.name)
  if (parsed && !parsed.ok) throw new CompaniesError('companies.invalid_request')
  const repo = await viewRepo(env, company.shardId)
  const owner = ownerOf(company)
  const view = await repo.find(owner, id)
  if (!view) throw new CompaniesError('companies.view_not_found')
  const { table, ...saved } = view
  const name = parsed?.value
  // A refusal does not count in the company's limit.
  if (name !== undefined) {
    const { items } = await repo.list(owner, table)
    if (isNameTaken(name, { siblings: items, selfId: id }))
      throw new CompaniesError('companies.view_name_taken')
  }
  await countChange(env, { tenantId: company.tenantId, area: 'views', limit })

  const at = new Date().toISOString()
  if (!(await repo.update(owner, { id, table, name, state: input.state, at })))
    // Deleted meanwhile, or another view of the table holds the name.
    throw new CompaniesError(
      (await repo.find(owner, id)) ? 'companies.view_name_taken' : 'companies.view_not_found',
    )

  return { id, name: name ?? saved.name, state: input.state ?? saved.state }
}
