import { and, eq } from 'drizzle-orm'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

export async function personSummaryRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The person as the company's shard has them and each access that is on, with its unit, in one batch; every join
    // stays inside the company. No person: they are not in it.
    read: async ({ tenantId, userId }: { tenantId: string; userId: string }) => {
      const [[person], roles] = await db.batch([
        db
          .select({
            name: members.name,
            email: members.email,
            status: members.status,
            createdAt: members.createdAt,
          })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.userId, userId))),
        db
          .select({
            roleKey: assignments.roleKey,
            unitId: units.id,
            unitName: units.name,
            unitPath: units.path,
          })
          .from(assignments)
          .innerJoin(
            members,
            and(eq(members.id, assignments.memberId), eq(members.tenantId, assignments.tenantId)),
          )
          .innerJoin(units, and(eq(units.id, assignments.unitId), eq(units.tenantId, tenantId)))
          .where(
            and(
              eq(assignments.tenantId, tenantId),
              eq(members.userId, userId),
              eq(units.isActive, true),
            ),
          ),
      ])

      return { person, roles }
    },
  }
}
