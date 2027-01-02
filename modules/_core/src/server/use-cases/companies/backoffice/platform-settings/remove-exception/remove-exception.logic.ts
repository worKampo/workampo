import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditActor } from '../../../../_shared/_repo/audit-event.d1.repo'
import { settingChangeRepo } from '../../../_repo/platform-settings/setting-change.d1.repo'
import { CompaniesError } from '../../../errors'
import { figureOf } from '../_shared/setting-view'
import { checkedReason, isException } from '../_shared/setting-write'

// Back to the general figure; what there is of more stays. A general setting has nothing to go back to.
export async function removeException(
  env: GlobalDbEnv,
  { id, reason, by }: { id: string; reason: string; by: AuditActor },
) {
  const repo = settingChangeRepo(env)
  const row = await repo.stored(id)
  if (!row || !isException(row)) throw new CompaniesError('companies.not_found')
  const removed = await repo.remove(row, {
    step: { kind: 'removed', before: figureOf(row.value) },
    reason: checkedReason(reason),
    by,
    at: new Date().toISOString(),
  })
  if (!removed) throw new CompaniesError('companies.stale_version')
}
