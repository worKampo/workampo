import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditActor } from '../../../../_shared/_repo/audit-event.d1.repo'
import { isStale } from '../../../../_shared/row-version'
import { settingChangeRepo } from '../../../_repo/platform-settings/setting-change.d1.repo'
import { CompaniesError } from '../../../errors'
import { figureOf } from '../_shared/setting-view'
import { checkedReason, isException } from '../_shared/setting-write'

type Input = { reason: string; version?: number | undefined }

// Back to the general figure; what there is of more stays. A general setting has nothing to go back to. Refused when
// somebody changed it since the `version` it was read at.
export async function removeException(
  env: GlobalDbEnv,
  { id, input, by }: { id: string; input: Input; by: AuditActor },
) {
  const repo = settingChangeRepo(env)
  const row = await repo.stored(id)
  if (!row || !isException(row)) throw new CompaniesError('companies.not_found')
  const reason = checkedReason(input.reason)
  if (isStale(row, input.version)) throw new CompaniesError('companies.stale_version')
  const removed = await repo.remove(row, {
    step: { kind: 'removed', before: figureOf(row.value) },
    reason,
    by,
    at: new Date().toISOString(),
  })
  if (!removed) throw new CompaniesError('companies.stale_version')
}
