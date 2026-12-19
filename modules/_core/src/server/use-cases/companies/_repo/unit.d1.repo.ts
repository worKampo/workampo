import { and, eq, inArray, isNull } from 'drizzle-orm'
import { units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

export async function unitRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    hasRoot: async (tenantId: string) =>
      !!(await db
        .select({ id: units.id })
        .from(units)
        .where(and(eq(units.id, tenantId), isNull(units.parentId)))
        .get()),

    // The companies among these that have their root, in one query.
    withRoot: async (tenantIds: string[]) =>
      new Set(
        (
          await db
            .select({ id: units.id })
            .from(units)
            .where(and(inArray(units.id, tenantIds), isNull(units.parentId)))
        ).map(({ id }) => id),
      ),

    // Unawaited, for a batch(). Keyed by the company id, so a retried creation writes nothing twice.
    // The root carries a copy of the company's name (ADR-0095 point 13).
    createRoot: ({
      tenantId,
      name,
      at,
      by,
    }: {
      tenantId: string
      name: string
      at: string
      by: string
    }) =>
      db
        .insert(units)
        .values({
          id: tenantId,
          tenantId,
          parentId: null,
          name,
          kind: 'company',
          path: `${tenantId}/`,
          isActive: true,
          createdAt: at,
          updatedAt: at,
          updatedBy: by,
        })
        .onConflictDoNothing(),
  }
}
