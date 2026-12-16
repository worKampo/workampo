import { and, eq, inArray } from 'drizzle-orm'
import { assignments } from '#server/db/schema/shard.d1'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

// D1 binds at most 100 parameters per query and each membership takes two.
const MEMBERSHIPS_PER_QUERY = 45

export async function assignmentRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // At most four rows: the unique index allows one per role on a unit.
    rolesOnUnit: ({
      tenantId,
      memberId,
      unitId,
    }: {
      tenantId: string
      memberId: string
      unitId: string
    }) =>
      db
        .select({ roleKey: assignments.roleKey })
        .from(assignments)
        .where(
          and(
            eq(assignments.tenantId, tenantId),
            eq(assignments.memberId, memberId),
            eq(assignments.unitId, unitId),
          ),
        )
        .all(),

    // The role keys of each membership on its company's root unit, whose id is the company's id. A member
    // id belongs to one company, and each row comes back with its own pair, so no row crosses companies.
    rolesOnRoots: async (memberships: readonly { tenantId: string; memberId: string }[]) => {
      const chunks: (typeof memberships)[] = []
      for (let i = 0; i < memberships.length; i += MEMBERSHIPS_PER_QUERY)
        chunks.push(memberships.slice(i, i + MEMBERSHIPS_PER_QUERY))
      const rows = await Promise.all(
        chunks.map((chunk) =>
          db
            .select({
              tenantId: assignments.tenantId,
              memberId: assignments.memberId,
              roleKey: assignments.roleKey,
            })
            .from(assignments)
            .where(
              and(
                inArray(
                  assignments.tenantId,
                  chunk.map(({ tenantId }) => tenantId),
                ),
                inArray(
                  assignments.memberId,
                  chunk.map(({ memberId }) => memberId),
                ),
                eq(assignments.unitId, assignments.tenantId),
              ),
            )
            .all(),
        ),
      )

      return rows.flat()
    },
  }
}
