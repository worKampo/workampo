import { and, eq, lt, ne, sql } from 'drizzle-orm'
import { assignments, members } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

type MemberKey = { tenantId: string; memberId: string }

const OWNER: typeof assignments.$inferSelect.roleKey = 'owner'

// The writes of a member in the shard that #594 uses, with no rule of who may write them. Each stays inside its
// company.
export async function shardMemberWritesRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  const ofCompany = ({ tenantId, memberId }: MemberKey) =>
    and(eq(members.id, memberId), eq(members.tenantId, tenantId))

  return {
    // The member on its way out, from `at`; a member already leaving keeps the instant they started. Says whether
    // it wrote.
    setLeaving: async ({ at, by, ...key }: MemberKey & { at: string; by: string }) =>
      (
        await db
          .update(members)
          .set({ status: 'leaving', updatedAt: at, updatedBy: by })
          .where(and(ofCompany(key), ne(members.status, 'leaving')))
          .returning({ id: members.id })
      ).length > 0,

    // The cleanup that ends a removal, in one batch: the member to leaving at `before` (if a failure left them
    // active), their accesses created strictly before that instant deleted, then the member, only while leaving.
    // An access created later stays (E20), and a retry deletes nothing new. An owner's access and its member are
    // never deleted (ownership passes first, even if it passed after the rules read). Says whether the member is
    // gone, so the membership is deleted only then.
    finishRemoval: async ({ before, by, ...key }: MemberKey & { before: string; by: string }) => {
      const holdsOwner = sql`exists (select 1 from ${assignments} where ${assignments.tenantId} = ${key.tenantId} and ${assignments.memberId} = ${key.memberId} and ${assignments.roleKey} = ${OWNER})`
      const [, , , left] = await db.batch([
        db
          .update(members)
          .set({ status: 'leaving', updatedAt: before, updatedBy: by })
          .where(and(ofCompany(key), ne(members.status, 'leaving'))),
        db
          .delete(assignments)
          .where(
            and(
              eq(assignments.tenantId, key.tenantId),
              eq(assignments.memberId, key.memberId),
              lt(assignments.createdAt, before),
              ne(assignments.roleKey, OWNER),
            ),
          ),
        db
          .delete(members)
          .where(and(ofCompany(key), eq(members.status, 'leaving'), sql`not ${holdsOwner}`)),
        db.select({ id: members.id }).from(members).where(ofCompany(key)),
      ])
      return left.length === 0
    },
  }
}
