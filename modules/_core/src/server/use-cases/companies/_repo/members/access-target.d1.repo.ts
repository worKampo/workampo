import { and, eq } from 'drizzle-orm'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// What giving, changing or removing an access (#593) and removing a member (#594) read before the rules decide:
// the member it is for (with their status), every access they hold with its unit's path, and the unit asked for,
// in one batch and all inside the company.
export async function accessTargetRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The member a person is in the company, whatever their status.
    memberId: async ({ tenantId, userId }: { tenantId: string; userId: string }) =>
      (
        await db
          .select({ id: members.id })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.userId, userId)))
      )[0]?.id,

    // Undefined parts when the member or the unit is not of the company.
    read: async ({
      tenantId,
      memberId,
      unitId,
    }: {
      tenantId: string
      memberId: string
      unitId: string
    }) => {
      const [member, accesses, unit] = await db.batch([
        db
          .select({ id: members.id, userId: members.userId, status: members.status })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.id, memberId))),
        db
          .select({
            id: assignments.id,
            roleKey: assignments.roleKey,
            unitId: assignments.unitId,
            unitPath: units.path,
            isUnitActive: units.isActive,
          })
          .from(assignments)
          .innerJoin(units, and(eq(units.id, assignments.unitId), eq(units.tenantId, tenantId)))
          .where(and(eq(assignments.tenantId, tenantId), eq(assignments.memberId, memberId))),
        db
          .select({ id: units.id, path: units.path, isActive: units.isActive })
          .from(units)
          .where(and(eq(units.tenantId, tenantId), eq(units.id, unitId))),
      ])

      return { member: member[0], accesses, unit: unit[0] }
    },

    // What removing a member reads before the rules decide (#594): the member, undefined when not of the company,
    // when and by whom they were last changed, and the role and unit of every access they hold, in one batch.
    readMember: async ({ tenantId, memberId }: { tenantId: string; memberId: string }) => {
      const [member, accesses] = await db.batch([
        db
          .select({
            id: members.id,
            userId: members.userId,
            status: members.status,
            updatedAt: members.updatedAt,
            updatedBy: members.updatedBy,
          })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.id, memberId))),
        db
          .select({
            id: assignments.id,
            createdAt: assignments.createdAt,
            roleKey: assignments.roleKey,
            unitId: assignments.unitId,
            unitPath: units.path,
          })
          .from(assignments)
          .innerJoin(units, and(eq(units.id, assignments.unitId), eq(units.tenantId, tenantId)))
          .where(and(eq(assignments.tenantId, tenantId), eq(assignments.memberId, memberId))),
      ])

      return { member: member[0], accesses }
    },
  }
}
