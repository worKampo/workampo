import { and, eq, lt, ne } from 'drizzle-orm'
import { assignments } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

type AccessKey = { tenantId: string; memberId: string; unitId: string }

type Role = typeof assignments.$inferSelect.roleKey

// The writes of a member's accesses in the shard, with no rule of who may write them (#593 and #594 bring it).
// One access per person and unit (E11). Every write stays inside its company and says whether it wrote.
export async function assignmentWritesRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Gives the member `roleKey` on the unit, or changes the role of the one access they have there: the role and
    // when it was given move to the new ones and the row keeps its id. The same role again writes nothing.
    upsert: async ({
      tenantId,
      memberId,
      unitId,
      roleKey,
      at,
    }: AccessKey & { roleKey: Role; at: string }) =>
      (
        await db
          .insert(assignments)
          .values({ id: crypto.randomUUID(), tenantId, memberId, unitId, roleKey, createdAt: at })
          .onConflictDoUpdate({
            target: [assignments.tenantId, assignments.memberId, assignments.unitId],
            set: { roleKey, createdAt: at },
            setWhere: ne(assignments.roleKey, roleKey),
          })
          .returning({ id: assignments.id })
      ).length > 0,

    // Removes the member's access on the unit.
    remove: async ({ tenantId, memberId, unitId }: AccessKey) =>
      (
        await db
          .delete(assignments)
          .where(
            and(
              eq(assignments.tenantId, tenantId),
              eq(assignments.memberId, memberId),
              eq(assignments.unitId, unitId),
            ),
          )
          .returning({ id: assignments.id })
      ).length > 0,

    // Removes the member's accesses given strictly before `before`: the cleanup after a removal, where an access
    // given again later stays.
    removeOfMemberBefore: async ({
      tenantId,
      memberId,
      before,
    }: {
      tenantId: string
      memberId: string
      before: string
    }) =>
      (
        await db
          .delete(assignments)
          .where(
            and(
              eq(assignments.tenantId, tenantId),
              eq(assignments.memberId, memberId),
              lt(assignments.createdAt, before),
            ),
          )
          .returning({ id: assignments.id })
      ).length > 0,
  }
}
