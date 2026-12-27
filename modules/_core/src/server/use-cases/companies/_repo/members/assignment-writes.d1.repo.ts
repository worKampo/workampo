import { and, eq, ne, notInArray, sql } from 'drizzle-orm'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

type AccessKey = { tenantId: string; memberId: string; unitId: string }

type AccessId = { tenantId: string; id: string }

type Role = typeof assignments.$inferSelect.roleKey

const OWNER: Role = 'owner'

// The writes of a member's accesses in the shard, with no rule of who may write them (#593 and #594 bring it).
// One access per person and unit (E11). Every write stays inside its company and says whether it wrote. Giving,
// changing and removing never touch an owner's access, even if ownership changed after the rules read it (#593):
// only passing the ownership does. With `unitPath`, they write only while the unit is still where the rules saw it,
// so a unit moved out of the caller's branch meanwhile is left alone. Giving and changing write only while the
// member is active (#594): an access given to someone leaving would outlive the cleanup. Removing leaves them another
// access on a unit that is on (#413): of two removals at once, the second writes nothing.
export async function assignmentWritesRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  // The access's unit still lies at `unitPath`, in the company.
  const unitStillAt = (tenantId: string, unitPath: string | undefined) =>
    unitPath === undefined
      ? undefined
      : sql`exists (select 1 from ${units} where ${units.tenantId} = ${tenantId} and ${units.id} = ${assignments.unitId} and ${units.path} = ${unitPath})`

  // The access's member is active, in the company.
  const memberActive = (tenantId: string) =>
    sql`exists (select 1 from ${members} where ${members.tenantId} = ${tenantId} and ${members.id} = ${assignments.memberId} and ${members.status} = 'active')`

  // The access's member has another one, on a unit that is on.
  const hasAnother = (tenantId: string) =>
    sql`exists (select 1 from core_assignments other join core_units u on u.id = other.unit_id and u.tenant_id = other.tenant_id and u.is_active = 1
      where other.tenant_id = ${tenantId} and other.member_id = ${assignments.memberId} and other.id <> ${assignments.id})`

  return {
    // Gives the member `roleKey` on the unit, or changes the role of the one access they have there: the role and
    // when it was given move to the new ones and the row keeps its id. The same role again writes nothing, nor does
    // a unit or a member of another company: the row is written only from the company's own unit and member.
    upsert: async ({
      tenantId,
      memberId,
      unitId,
      unitPath,
      roleKey,
      at,
    }: AccessKey & { unitPath?: string; roleKey: Role; at: string }) =>
      (
        await db
          .insert(assignments)
          // In the table's column order: id, tenant_id, member_id, role_key, unit_id, created_at.
          .select(
            sql`select ${crypto.randomUUID()}, ${units.tenantId}, ${members.id}, ${roleKey}, ${units.id}, ${at}
              from ${units} inner join ${members} on ${members.tenantId} = ${units.tenantId}
              where ${units.tenantId} = ${tenantId} and ${units.id} = ${unitId} and ${members.id} = ${memberId}
              and ${members.status} = 'active'
              ${unitPath === undefined ? sql`` : sql`and ${units.path} = ${unitPath}`}`,
          )
          .onConflictDoUpdate({
            target: [assignments.tenantId, assignments.memberId, assignments.unitId],
            set: { roleKey, createdAt: at },
            setWhere: notInArray(assignments.roleKey, [roleKey, OWNER]),
          })
          .returning({ id: assignments.id })
      ).length > 0,

    // Changes the role of the access `id`, the one the rules saw, to `roleKey`: never inserts, so an access removed
    // meanwhile is not given back. The same role again writes nothing.
    change: async ({
      tenantId,
      id,
      unitPath,
      roleKey,
      at,
    }: AccessId & { unitPath?: string; roleKey: Role; at: string }) =>
      (
        await db
          .update(assignments)
          .set({ roleKey, createdAt: at })
          .where(
            and(
              eq(assignments.tenantId, tenantId),
              eq(assignments.id, id),
              notInArray(assignments.roleKey, [roleKey, OWNER]),
              unitStillAt(tenantId, unitPath),
              memberActive(tenantId),
            ),
          )
          .returning({ id: assignments.id })
      ).length > 0,

    // Removes the access `id`, the one the rules saw, unless it is an owner's: an access given again meanwhile is
    // another row and stays.
    remove: async ({ tenantId, id, unitPath }: AccessId & { unitPath?: string }) =>
      (
        await db
          .delete(assignments)
          .where(
            and(
              eq(assignments.tenantId, tenantId),
              eq(assignments.id, id),
              ne(assignments.roleKey, OWNER),
              unitStillAt(tenantId, unitPath),
              hasAnother(tenantId),
            ),
          )
          .returning({ id: assignments.id })
      ).length > 0,
  }
}
