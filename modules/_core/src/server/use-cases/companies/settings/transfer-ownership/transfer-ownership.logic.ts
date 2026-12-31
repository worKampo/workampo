import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { can } from '#domain/companies/permissions/can/can'
import { pathOf } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { ownershipRepo } from '../../_repo/members/ownership.d1.repo'
import { CompaniesError } from '../../errors'
import type { Caller } from '../../members/access-change/access-change.logic'
import { now } from '../../units/units.unit-scope.logic'

// The owner passes the company to one of its administrators and stays as one.
export async function transferOwnership(
  env: GlobalDbEnv,
  { company: caller, to }: { company: Caller; to: string },
) {
  const { company, permissions, userId, requestId, limit } = caller
  const action = coreModule.actions['core.company.transfer']
  if (!can(permissions, { action, unitPath: pathOf('', company.tenantId) }))
    throw new CompaniesError('companies.forbidden')

  await passOwnership(env, { company, from: userId, to, by: { userId, requestId }, limit })
}

type PassOwnership = {
  company: { tenantId: string; shardId: string }
  // The owner whoever asks is looking at: if the company has another by then, nothing is written.
  from: string
  to: string
  by: AuditActor
  limit: ChangeLimit
}

// Passes the ownership from one person to another, with no rule of who may ask: the backoffice (#339) uses it too, and
// there `by` is not the owner. Only an administrator of the whole company receives it, active and not leaving, neither
// in DB_GLOBAL, where a removal starts, nor in the shard, whose write checks it again. A removal that starts between
// the two finds the access renewed, and decides again that an owner is not removed (#594).
export async function passOwnership(
  env: GlobalDbEnv,
  { company: { tenantId, shardId }, from, to, by, limit }: PassOwnership,
) {
  const ownership = await ownershipRepo(env, shardId)
  const receiver = { tenantId, userId: to }
  const refusal = async () =>
    new CompaniesError(
      (await ownership.isOwner({ tenantId, userId: from }))
        ? 'companies.receiver_unavailable'
        : 'companies.forbidden',
    )
  const mayReceive =
    (await ownership.mayReceive(receiver)) && (await membershipWritesRepo(env).isActive(receiver))
  if (!mayReceive) throw await refusal()

  await countChange(env, { tenantId, area: 'accesses', limit })
  if (!(await ownership.pass({ tenantId, from, to, at: now(), by }))) throw await refusal()
}
