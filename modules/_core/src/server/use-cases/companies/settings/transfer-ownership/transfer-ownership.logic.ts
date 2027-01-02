import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { fits } from '#domain/_shared/platform-setting/platform-setting'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { ownershipRepo } from '../../_repo/members/ownership.d1.repo'
import { ownershipIndexRepo } from '../../_repo/ownership-index.d1.repo'
import { ownedUsage } from '../../_shared/company-usage'
import { CompaniesError } from '../../errors'
import type { Caller } from '../../members/access-change/access-change.logic'
import { now } from '../../units/units.unit-scope.logic'
import { requireTransfer } from '../_shared/require-transfer'

// The owner passes the company to one of its administrators and stays as one.
export async function transferOwnership(
  env: GlobalDbEnv,
  { company: caller, to }: { company: Caller; to: string },
) {
  const { company, permissions, userId, requestId, limit } = caller
  requireTransfer(permissions, company.tenantId)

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
// the two finds the access renewed, and decides again that an owner is not removed (#594). Nor does it go to who owns
// as many companies as they may (#827).
export async function passOwnership(
  env: GlobalDbEnv,
  { company: { tenantId, shardId }, from, to, by, limit }: PassOwnership,
) {
  const ownership = await ownershipRepo(env, shardId)
  const receiver = { tenantId, userId: to }
  const refusal = async (
    code:
      | 'companies.receiver_unavailable'
      | 'companies.receiver_at_limit' = 'companies.receiver_unavailable',
  ) =>
    new CompaniesError(
      (await ownership.isOwner({ tenantId, userId: from })) ? code : 'companies.forbidden',
    )
  const mayReceive =
    (await ownership.mayReceive(receiver)) && (await membershipWritesRepo(env).isActive(receiver))
  if (!mayReceive) throw await refusal()
  if (!fits((await ownedUsage(env, [to]))(to))) throw await refusal('companies.receiver_at_limit')

  await countChange(env, { tenantId, area: 'accesses', limit })
  const at = now()
  if (!(await ownership.pass({ tenantId, from, to, at, by }))) throw await refusal()

  // The ownership has passed already, so a failure here is no error for whoever asked: the daily cron puts DB_GLOBAL
  // right, from the owner the shard has (reconcile-shard.logic.ts).
  await ownershipIndexRepo(env)
    .follow({ tenantId, from, to, at, by: by.userId })
    .catch(reportUnfollowed)
}

// Only that it happened: never who it was about.
function reportUnfollowed(error: unknown) {
  console.error(
    JSON.stringify({
      event: 'companies.ownership_index_behind',
      error: error instanceof Error ? error.name : 'unknown',
    }),
  )
}
