import { and, eq, lt, ne, notInArray, sql } from 'drizzle-orm'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

type AccessKey = { tenantId: string; memberId: string; unitId: string }

type Role = typeof assignments.$inferSelect.roleKey

const OWNER: Role = 'owner'

// The writes of a member's accesses in the shard, with no rule of who may write them (#593 and #594 bring it).
// One access per person and unit (E11). Every write stays inside its company and says whether it wrote. Giving,
// changing and removing never touch an owner's access, even if ownership changed after the rules read it (#593):
// only passing the ownership does.
export async function assignmentWritesRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Gives the member `roleKey` on the unit, or changes the role of the one access they have there: the role and
    // when it was given move to the new ones and the row keeps its id. The same role again writes nothing, nor does
    // a unit or a member of another company: the row is written only from the company's own unit and member.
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
          // In the table's column order: id, tenant_id, member_id, role_key, unit_id, created_at.
          .select(
            sql`select ${crypto.randomUUID()}, ${units.tenantId}, ${members.id}, ${roleKey}, ${units.id}, ${at}
              from ${units} inner join ${members} on ${members.tenantId} = ${units.tenantId}
              where ${units.tenantId} = ${tenantId} and ${units.id} = ${unitId} and ${members.id} = ${memberId}`,
          )
          .onConflictDoUpdate({
            target: [assignments.tenantId, assignments.memberId, assignments.unitId],
            set: { roleKey, createdAt: at },
            setWhere: notInArray(assignments.roleKey, [roleKey, OWNER]),
          })
          .returning({ id: assignments.id })
      ).length > 0,

    // Removes the member's access on the unit, unless it is an owner's.
    remove: async ({ tenantId, memberId, unitId }: AccessKey) =>
      (
        await db
          .delete(assignments)
          .where(
            and(
              eq(assignments.tenantId, tenantId),
              eq(assignments.memberId, memberId),
              eq(assignments.unitId, unitId),
              ne(assignments.roleKey, OWNER),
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
