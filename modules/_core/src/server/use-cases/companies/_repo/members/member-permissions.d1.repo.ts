import { and, eq } from 'drizzle-orm'
import { memberAccesses, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// The shard's half of the single read point of a member's permissions (#591, decision 5 of #74), read on every
// request and never kept between them.
export async function memberPermissionsRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The user's member in the company and their accesses, each with its unit's path and state, in one batch;
    // every join stays inside the company. Undefined when the user has no member there.
    read: async ({ tenantId, userId }: { tenantId: string; userId: string }) => {
      const [member, accesses] = await db.batch([
        db
          .select({ id: members.id, status: members.status })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.userId, userId))),
        db
          .select({ roleKey: memberAccesses.roleKey, path: units.path, isActive: units.isActive })
          .from(memberAccesses)
          .innerJoin(
            members,
            and(
              eq(members.id, memberAccesses.memberId),
              eq(members.tenantId, memberAccesses.tenantId),
            ),
          )
          .innerJoin(units, and(eq(units.id, memberAccesses.unitId), eq(units.tenantId, tenantId)))
          .where(and(eq(memberAccesses.tenantId, tenantId), eq(members.userId, userId))),
      ])
      const [found] = member
      if (!found) return undefined

      return { memberId: found.id, status: found.status, accesses }
    },
  }
}
