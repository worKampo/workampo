import { and, eq } from 'drizzle-orm'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// What giving, changing or removing an access reads before the rules decide (#593): the member it is for (with
// their status, #594), every
// access they hold with its unit's path, and the unit asked for, in one batch and all inside the company.
export async function accessTargetRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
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
          .select({ id: members.id, status: members.status })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.id, memberId))),
        db
          .select({
            id: assignments.id,
            roleKey: assignments.roleKey,
            unitId: assignments.unitId,
            unitPath: units.path,
          })
          .from(assignments)
          .innerJoin(units, and(eq(units.id, assignments.unitId), eq(units.tenantId, tenantId)))
          .where(and(eq(assignments.tenantId, tenantId), eq(assignments.memberId, memberId))),
        db
          .select({ id: units.id, path: units.path })
          .from(units)
          .where(and(eq(units.tenantId, tenantId), eq(units.id, unitId))),
      ])

      return { member: member[0], accesses, unit: unit[0] }
    },
  }
}
