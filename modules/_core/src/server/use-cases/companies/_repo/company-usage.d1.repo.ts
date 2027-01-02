import { and, count, eq, gt, isNotNull, ne } from 'drizzle-orm'
import { members, units } from '#server/db/schema/shard.d1'
import { invitations } from '#server/db/schema/shard-invitations.d1'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

// How much a company has of what its limits count, in its shard.
export async function companyUsageRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Its people, but those leaving, and its open invitations that have not expired.
    people: async ({ tenantId, at }: { tenantId: string; at: string }) => {
      const [[inside], [invited]] = await db.batch([
        db
          .select({ people: count() })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), ne(members.status, 'leaving'))),
        db
          .select({ people: count() })
          .from(invitations)
          .where(
            and(
              eq(invitations.tenantId, tenantId),
              eq(invitations.status, 'pending'),
              gt(invitations.expiresAt, at),
            ),
          ),
      ])

      return (inside?.people ?? 0) + (invited?.people ?? 0)
    },
    // Its units, those turned off too, but never the company itself.
    places: async (tenantId: string) => {
      const [row] = await db
        .select({ places: count() })
        .from(units)
        .where(and(eq(units.tenantId, tenantId), isNotNull(units.parentId)))

      return row?.places ?? 0
    },
  }
}
