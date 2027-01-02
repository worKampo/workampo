import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { coreLimits } from '#module'
import type { AuditActor } from '../../../../_shared/_repo/audit-event.d1.repo'
import { readLimit } from '../../../../_shared/read-limit/read-limit'
import { limitRequestRepo } from '../../../_repo/platform-settings/limit-request.d1.repo'
import { declineRequest as decline } from '../../../_repo/platform-settings/request-answer.d1.repo'
import { CompaniesError } from '../../../errors'
import { checkedReason, isSettingKey } from '../_shared/setting-write'

// Leaves a limit as it is though they asked for more. The reason is their answer: whoever reaches the limit reads it.
export async function declineRequest(
  env: GlobalDbEnv,
  { id, reason, by }: { id: string; reason: string; by: AuditActor },
) {
  const answer = checkedReason(reason)
  const request = await limitRequestRepo(env).byId(id)
  if (!request || !isSettingKey(request.key)) throw new CompaniesError('companies.not_found')
  const { key, tenantId, userId } = request
  const max = await readLimit(env, {
    setting: coreLimits[key],
    tenantId,
    ...(userId !== null && { userId }),
  })
  const at = new Date().toISOString()
  if (!(await decline(env, { request, max, reason: answer, by, at })))
    throw new CompaniesError('companies.request_answered')
}
