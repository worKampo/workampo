import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { checkMemberRemoval } from '#domain/companies/permissions/member-removal/member-removal'
import { accessTargetRepo } from '../../_repo/members/access-target.d1.repo'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { shardMemberWritesRepo } from '../../_repo/members/shard-member-writes.d1.repo'
import { CompaniesError } from '../../errors'
import { now } from '../../units/units.unit-scope.logic'
import { type Caller, retried } from '../access-change/access-change.logic'

// Removing a person from the company (#594), for #414 to call, in two steps (ADR-0072, decision 4 of #74).
// removeMember sets the membership «leaving» in DB_GLOBAL first, which cuts every access at once, then the shard
// member. finishRemoval, the shard's cleanup, deletes their accesses created before that instant and the member
// in one batch, then the membership: the person is «removed». It can be retried: it repeats only what is missing.
// Who relaunches a cleanup that failed is #414's.

const OWNER = 'owner'

// The rules first, from one read of the shard (the same as removing each of their accesses, E13–E15), then the two
// writes, DB_GLOBAL first, with one instant. The shard writes only while the accesses are the ones the rules read:
// if one was given, changed or moved meanwhile, DB_GLOBAL goes back to what it was and the whole removal is decided
// again, once (`retried`), so it never reaches beyond what the caller may remove. A removal already started keeps
// its instant and author in both databases. For #414 and #325: two removals at once, one undoing DB_GLOBAL while the
// other reused its instant, can leave the shard leaving and DB_GLOBAL not; the person stays out (the shard decides)
// and the daily copy, or removing again, brings DB_GLOBAL back to leaving. Three calls; with requireMember's two, five; six when it reads the
// instant of a removal already started.
export async function removeMember(
  env: GlobalDbEnv,
  { company, memberId }: { company: Caller; memberId: string },
) {
  const { tenantId, shardId } = company.company
  const memberships = membershipWritesRepo(env)
  const shard = await shardMemberWritesRepo(env, shardId)
  await retried(async () => {
    const read = await (await accessTargetRepo(env, shardId)).readMember({ tenantId, memberId })
    if (read.member === undefined) throw new CompaniesError('companies.not_found')
    const verdict = checkMemberRemoval(
      { memberId: company.company.memberId, access: company.access },
      {
        memberId,
        isOwner: read.accesses.some((access) => access.roleKey === OWNER),
        accessPaths: read.accesses.map((access) => access.unitPath),
      },
    )
    if (!verdict.ok) throw new CompaniesError(verdict.code)

    const key = { tenantId, id: memberId }
    const stamp = { at: now(), by: company.userId }
    const wrote = await memberships.setLeaving({ ...key, ...stamp })
    const leaving = wrote ? stamp : ((await memberships.leaving(key)) ?? stamp)
    if (await shard.setLeaving({ tenantId, memberId, ...leaving, seen: read.accesses })) return true
    if (wrote && read.member.status !== 'leaving')
      await memberships.restore({ ...key, ...stamp, status: read.member.status })
    return false
  })
}

// The cleanup of someone leaving, from the instant DB_GLOBAL says they started: nothing when they are not leaving
// (never removed, or already removed). Three calls.
// What it relies on, for #414 and #325: a member id is never reused on rejoin (a stale cleanup would act on the new
// member) and passing the ownership refuses someone leaving. If removeMember's shard write failed, an access given
// by a request that read DB_GLOBAL before removeMember wrote there can still outlive the cleanup.
export async function finishRemoval(
  env: GlobalDbEnv,
  { tenantId, shardId, memberId }: { tenantId: string; shardId: string; memberId: string },
) {
  const memberships = membershipWritesRepo(env)
  const leaving = await memberships.leaving({ id: memberId, tenantId })
  if (leaving === undefined) return
  const gone = await (await shardMemberWritesRepo(env, shardId)).finishRemoval({
    tenantId,
    memberId,
    before: leaving.at,
    by: leaving.by,
  })
  // A member kept because they hold the owner's access keeps their membership too: never a lone shard row.
  if (gone) await memberships.remove({ id: memberId, tenantId })
}
