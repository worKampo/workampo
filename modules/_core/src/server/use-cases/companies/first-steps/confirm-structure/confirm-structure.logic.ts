import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { countChange } from '../../../_shared/rate-limit/company-change/company-change'
import { firstStepsRepo } from '../../_repo/history/first-steps.d1.repo'
import type { Caller } from '../../members/access-change/access-change.logic'
import { requireCompanyEdit } from '../../require-company-edit'

// «Está bien así» of the structure: the company works in a single place, so its step is done with no unit added. Once
// it is, by this or by a unit, saying it again writes nothing, nor counts.
export async function confirmStructure(env: GlobalDbEnv, caller: Caller) {
  const { company, permissions, userId, requestId, limit } = caller
  const { tenantId, name, shardId } = company
  requireCompanyEdit(permissions, tenantId)

  const at = new Date().toISOString()
  const steps = await firstStepsRepo(env, shardId)
  if ((await steps.read({ tenantId, name })).isOrganized) return

  await countChange(env, { tenantId, area: 'units', limit })
  await steps.confirmStructure({ tenantId, name, by: { userId, requestId }, at })
}
