import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { fits } from '#domain/_shared/platform-setting/platform-setting'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { ownershipRepo } from '../../_repo/members/ownership.d1.repo'
import { ownedUsage } from '../../_shared/company-usage'
import type { CompanyVariables } from '../../require-member.middleware'
import { requireTransfer } from '../_shared/require-transfer'

type Asked = { company: CompanyVariables['company']; permissions: MemberPermissions }

// The administrators of the whole company its owner may pass it to: the same rule the transfer checks again. All of
// them, with no pages: they are few, and one left out could not be chosen. `isFull`: they own as
// many companies as they may, so they are listed but cannot receive it (#827).
export async function listOwnerCandidates(env: GlobalDbEnv, { company, permissions }: Asked) {
  const { tenantId, shardId } = company
  requireTransfer(permissions, tenantId)
  const [candidates, inactive] = await Promise.all([
    (await ownershipRepo(env, shardId)).candidates(tenantId),
    membershipWritesRepo(env).inactiveUserIds(tenantId),
  ])
  const isInactive = new Set(inactive)

  const active = candidates.filter(({ userId }) => !isInactive.has(userId))
  const usageOf = await ownedUsage(
    env,
    active.map(({ userId }) => userId),
  )

  return { items: active.map((person) => ({ ...person, isFull: !fits(usageOf(person.userId)) })) }
}
