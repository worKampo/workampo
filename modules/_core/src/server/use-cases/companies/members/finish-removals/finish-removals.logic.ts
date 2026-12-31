import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { accessTargetRepo } from '../../_repo/members/access-target.d1.repo'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { shardMemberWritesRepo } from '../../_repo/members/shard-member-writes.d1.repo'
import { cleanUp, OWNER, reportUnfinished } from '../remove-member/remove-member.logic'

// A removal younger than this may still be under way in its own request.
const UNDER_WAY_MS = 10 * 60 * 1000
// paid-plan(ADR-0096): D1 Free allows 50 queries per cron run, shared with the reconcile of the copies, which goes
// without what this spends: at most two people a run, 11 queries.
// Upgrade: on Workers Paid, raise PEOPLE.
const PEOPLE = 2
// The lookup of the shard's binding, the read, the entry of the history and the two of the cleanup.
const QUERIES_PER_PERSON = 5

// Ticket #414 (E2b): the daily cron ends the removals whose cleanup failed, and answers the queries it spent, for
// what runs after it. It never throws. Which ones is drawn at random, so one that always fails never keeps the
// others waiting.
export async function finishRemovals(env: GlobalDbEnv, now: Date) {
  let spent = 1
  try {
    const before = new Date(now.getTime() - UNDER_WAY_MS).toISOString()
    for (const removal of await membershipWritesRepo(env).unfinished({ before, limit: PEOPLE })) {
      spent += QUERIES_PER_PERSON
      await finish(env, removal).catch(reportUnfinished)
    }
  } catch (error) {
    reportUnfinished(error)
  }

  return spent
}

type Removal = { tenantId: string; shardId: string; memberId: string; at: string; by: string }

// A shard that never got to know leaves its entry in the history now, dated when the person was removed. The one who
// holds the ownership is never removed, whatever DB_GLOBAL says: they received it while a removal that then broke was
// starting (#360), so DB_GLOBAL goes back to letting them in.
async function finish(env: GlobalDbEnv, removal: Removal) {
  const { tenantId, shardId, memberId, at, by } = removal
  const { member, accesses } = await (await accessTargetRepo(env, shardId)).readMember({
    tenantId,
    memberId,
  })
  if (accesses.some(({ roleKey }) => roleKey === OWNER)) {
    if (member && member.status !== 'leaving')
      await membershipWritesRepo(env).restore({
        id: memberId,
        tenantId,
        at,
        by,
        status: member.status,
      })
    return
  }
  if (member && member.status !== 'leaving') {
    const isLeaving = await (await shardMemberWritesRepo(env, shardId)).setLeaving({
      tenantId,
      memberId,
      userId: member.userId,
      at,
      by: { userId: by, requestId: crypto.randomUUID() },
      seen: accesses,
    })
    // What was read changed meanwhile: the next run decides.
    if (!isLeaving) return
  }
  await cleanUp(env, removal)
}
