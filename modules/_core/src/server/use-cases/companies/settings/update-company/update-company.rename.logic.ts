import { newId } from '@workampo/server/crypto/uuid'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { isStale } from '../../../_shared/row-version'
import { companyNameRepo } from '../../_repo/company-name.d1.repo'
import { type CopiesEnv, sendRenamedCompany } from '../../copies/send-copies/send-copies.logic'
import { CompaniesError } from '../../errors'

type RenameCompany = {
  company: { tenantId: string; shardId: string }
  by: AuditActor
  limit: ChangeLimit
  name: string
  version?: number | undefined
}

// Each lost race means another change was written: more than these in a row is no person's doing.
const ATTEMPTS = 5

// The name in DB_GLOBAL, and then its copy in the shard with the history entry, sent only once the name is written: an
// entry never tells a change that was not made. The name it already has writes nothing. Made on an older version
// of the company, a 409; without one, it is made on whatever is there. Answers the name and the version it leaves.
export async function renameCompany(
  env: CopiesEnv,
  { company, by, limit, name, version }: RenameCompany,
) {
  const { tenantId, shardId } = company
  const names = companyNameRepo(env)

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const read = await names.find(tenantId)
    if (!read) throw new CompaniesError('companies.not_found')
    if (read.name === name) return { name, version: read.version }
    if (isStale(read, version)) throw new CompaniesError('companies.stale_version')
    if (attempt === 1) await countChange(env, { tenantId, area: 'settings', limit })

    const changedAt = laterThan(read.updatedAt)
    const left = await names.rename({ tenantId, read, name, at: changedAt, by: by.userId })
    if (left === undefined) continue
    await sendRenamedCompany(env, {
      kind: 'company',
      shardId,
      tenantId,
      name,
      logoKey: read.logoKey,
      changedAt,
      renamed: {
        entryId: newId(),
        before: read.name,
        userId: by.userId,
        requestId: by.requestId,
      },
    })

    return { name, version: left }
  }

  throw new Error('the company kept changing while it was renamed')
}

// Now, or just after the change it follows: the copy only takes a newer date (ADR-0096).
const laterThan = (date: string) =>
  new Date(Math.max(Date.now(), new Date(date).getTime() + 1)).toISOString()
