import { and, asc, eq, gt, inArray, isNull, lt, or } from 'drizzle-orm'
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

    // Writes each company's name and logo in its root unit only, where the copy is null or older than
    // the change (ADR-0096): a repeated or late copy writes nothing, and no other unit or company.
    applyRootCopies: async (copies: readonly RootCopy[]) => {
      const [first, ...rest] = copies.map((copy) =>
        db
          .update(units)
          .set({ name: copy.name, logoKey: copy.logoKey, copiedAt: copy.changedAt })
          .where(
            and(
              eq(units.id, copy.tenantId),
              eq(units.tenantId, copy.tenantId),
              isNull(units.parentId),
              or(isNull(units.copiedAt), lt(units.copiedAt, copy.changedAt)),
            ),
          ),
      )
      if (first) await db.batch([first, ...rest])
    },

    // A page of the shard's root units by company id, with the date of their copy.
    rootsPage: ({ after, limit }: { after: string; limit: number }) =>
      db
        .select({ tenantId: units.tenantId, copiedAt: units.copiedAt })
        .from(units)
        .where(and(isNull(units.parentId), gt(units.tenantId, after)))
        .orderBy(asc(units.tenantId))
        .limit(limit)
        .all(),
  }
}

type RootCopy = { tenantId: string; name: string; logoKey: string | null; changedAt: string }
