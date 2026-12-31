import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  checkMemberRemoval,
  type MemberRemovalTarget,
  type MemberRemovalVerdict,
} from '#domain/companies/permissions/member-removal/member-removal'
import { countChange } from '../../../_shared/rate-limit/company-change/company-change'
import { accessTargetRepo } from '../../_repo/members/access-target.d1.repo'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { shardMemberWritesRepo } from '../../_repo/members/shard-member-writes.d1.repo'
import { CompaniesError } from '../../errors'
import { now } from '../../units/units.unit-scope.logic'
import { type Caller, retried } from '../access-change/access-change.logic'

// Removing a person from the company (#594, #414), in two steps (ADR-0072, decision 4 of #74). removeMember sets the
// membership «leaving» in DB_GLOBAL first, which cuts every access at once, then the shard member, with the entry in
// the history. finishRemoval, the shard's cleanup, deletes their accesses created before that instant and the member
// in one batch, then the membership: the person is «removed». It can be retried: it repeats only what is missing.

export const OWNER = 'owner'

type Removal = { company: Caller; memberId: string }
type Target = { tenantId: string; shardId: string; memberId: string }

// Both steps in one request.
export async function removePerson(env: GlobalDbEnv, removal: Removal) {
  await removeMember(env, removal)
  await finishNow(env, removal)
}

// The cleanup in the request that started it. One that fails is tried once more and then left to the daily cron
// (finish-removals.logic.ts): the person is already out, so whoever asked gets no error.
export async function finishNow(env: GlobalDbEnv, { company, memberId }: Removal) {
  const { tenantId, shardId } = company.company
  const target = { tenantId, shardId, memberId }
  try {
    await finishRemoval(env, target).catch(() => finishRemoval(env, target))
  } catch (error) {
    reportUnfinished(error)
  }
}

// Only that it happened: never who it was about.
export function reportUnfinished(error: unknown) {
  console.error(
    JSON.stringify({
      event: 'members.removal_unfinished',
      error: error instanceof Error ? error.name : 'unknown',
    }),
  )
}

// The rules are the same as removing each of their accesses (E13–E15).
export async function removeMember(env: GlobalDbEnv, { company, memberId }: Removal) {
  const actor = { memberId: company.company.memberId, permissions: company.permissions }
  await startRemoval(env, {
    company,
    memberId,
    check: (target) => checkMemberRemoval(actor, target),
    isCounted: true,
  })
}

type Start = Removal & {
  // Who may start it. `hasOwner` is false only in a half-created company.
  check: (target: MemberRemovalTarget & { hasOwner: boolean }) => MemberRemovalVerdict
  // Whether it spends one of the company's removals.
  isCounted: boolean
  // What it answers when the accesses change under both attempts; without it, not found.
  interrupted?: CompaniesError['code']
}

// What removing someone and leaving (#768) share. The rules first, from one read of the shard, then the two writes,
// DB_GLOBAL first, with one instant. The shard writes only while the accesses are the ones the rules read: if one was
// given, changed or moved meanwhile, DB_GLOBAL goes back to what it was and the whole removal is decided again, once
// (`retried`), so it never reaches beyond what the caller may remove. A removal already started keeps its instant
// and author in both databases. Two removals at once, one undoing DB_GLOBAL while the other reused its instant, can
// leave the shard leaving and DB_GLOBAL not; the person stays out (the shard decides) and the daily copy, or removing
// again, brings DB_GLOBAL back to leaving. Four calls, one of them the count of the company's changes; five when it
// reads the instant of a removal already started.
export async function startRemoval(
  env: GlobalDbEnv,
  { company, memberId, check, isCounted, interrupted }: Start,
) {
  const { tenantId, shardId } = company.company
  const memberships = membershipWritesRepo(env)
  const shard = await shardMemberWritesRepo(env, shardId)
  await retried(async (isFirst) => {
    const readAt = now()
    const read = await (await accessTargetRepo(env, shardId)).readMember({ tenantId, memberId })
    if (read.member === undefined) throw new CompaniesError('companies.not_found')
    const { ownerId } = read
    const handover =
      ownerId === undefined ? undefined : { from: read.member.userId, to: ownerId, readAt }
    const verdict = check({
      memberId,
      isOwner: read.accesses.some((access) => access.roleKey === OWNER),
      accessPaths: read.accesses.map((access) => access.unitPath),
      hasOwner: ownerId !== undefined,
    })
    if (!verdict.ok) throw new CompaniesError(verdict.code)

    // Asking again for someone the shard already has leaving is a replay: it was counted when it started.
    if (isCounted && isFirst && read.member.status !== 'leaving')
      await countChange(env, { tenantId, area: 'removals', limit: company.limit })
    const key = { tenantId, id: memberId }
    const stamp = { at: now(), by: company.userId }
    const wrote = await memberships.setLeaving({ ...key, ...stamp, handover })
    const leaving = wrote ? stamp : ((await memberships.leaving(key)) ?? stamp)
    const isLeaving = await shard.setLeaving({
      tenantId,
      memberId,
      userId: read.member.userId,
      at: leaving.at,
      by: { userId: leaving.by, requestId: company.requestId },
      seen: read.accesses,
    })
    if (isLeaving) return true
    if (wrote && read.member.status !== 'leaving')
      await memberships.restore({ ...key, ...stamp, status: read.member.status })
    return false
  }, interrupted)
}

// The cleanup of someone leaving, from the instant DB_GLOBAL says they started: nothing when they are not leaving
// (never removed, or already removed). Three calls.
// What it relies on, also for #325: a member id is never reused on rejoin (a stale cleanup would act on the new
// member) and passing the ownership refuses someone leaving. If removeMember's shard write failed, an access given
// by a request that read DB_GLOBAL before removeMember wrote there can still outlive the cleanup.
export async function finishRemoval(env: GlobalDbEnv, target: Target) {
  const { tenantId, memberId } = target
  const leaving = await membershipWritesRepo(env).leaving({ id: memberId, tenantId })
  if (leaving) await cleanUp(env, { ...target, ...leaving })
}

// Two calls.
export async function cleanUp(
  env: GlobalDbEnv,
  { tenantId, shardId, memberId, at, by }: Target & { at: string; by: string },
) {
  const gone = await (await shardMemberWritesRepo(env, shardId)).finishRemoval({
    tenantId,
    memberId,
    before: at,
    by,
  })
  // A member kept because they hold the owner's access keeps their membership too: never a lone shard row.
  if (gone) await membershipWritesRepo(env).remove({ id: memberId, tenantId })
}
