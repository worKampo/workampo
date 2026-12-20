import { and, asc, eq, isNotNull, ne, or } from 'drizzle-orm'
import { units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// A unit as the units feature reads it; `parentId` null is the company's root.
const UNIT = {
  id: units.id,
  parentId: units.parentId,
  name: units.name,
  kind: units.kind,
  altKey: units.altKey,
  path: units.path,
  isActive: units.isActive,
  logoKey: units.logoKey,
}

// The company's tree of units as the units feature reads it, and the name and kind of a unit. Every
// query stays inside the one company.
export async function unitTreeRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Every unit of the company, root included, by path.
    list: (tenantId: string) =>
      db
        .select(UNIT)
        .from(units)
        .where(eq(units.tenantId, tenantId))
        .orderBy(asc(units.path))
        .all(),

    find: ({ tenantId, id }: { tenantId: string; id: string }) =>
      db
        .select(UNIT)
        .from(units)
        .where(and(eq(units.id, id), eq(units.tenantId, tenantId)))
        .get(),

    // The unit created with an Idempotency-Key, and the hash of the body that created it.
    createdWith: ({ tenantId, idempotencyKey }: { tenantId: string; idempotencyKey: string }) =>
      db
        .select({ id: units.id, bodyHash: units.bodyHash })
        .from(units)
        .where(and(eq(units.tenantId, tenantId), eq(units.idempotencyKey, idempotencyKey)))
        .get(),

    // The units right under a parent, for the check of a name among its siblings.
    children: ({ tenantId, parentId }: { tenantId: string; parentId: string }) =>
      db
        .select({ id: units.id, name: units.name, isActive: units.isActive })
        .from(units)
        .where(and(eq(units.tenantId, tenantId), eq(units.parentId, parentId)))
        .all(),

    // The kinds the company's units use, the root's own aside, for the suggestions.
    kindsInUse: async (tenantId: string) =>
      (
        await db
          .selectDistinct({ kind: units.kind })
          .from(units)
          .where(and(eq(units.tenantId, tenantId), isNotNull(units.parentId)))
          .orderBy(asc(units.kind))
          .all()
      ).map(({ kind }) => kind),

    // Writes the name and the kind given of a unit other than the root, only when one of them changes.
    // True when the row was written.
    update: async ({
      tenantId,
      id,
      name,
      kind,
      at,
      by,
    }: {
      tenantId: string
      id: string
      name?: string
      kind?: string
      at: string
      by: string
    }) => {
      const changes = [
        name === undefined ? undefined : ne(units.name, name),
        kind === undefined ? undefined : ne(units.kind, kind),
      ].filter((change) => change !== undefined)
      if (!changes.length) return false

      const written = await db
        .update(units)
        .set({
          ...(name !== undefined && { name }),
          ...(kind !== undefined && { kind }),
          updatedAt: at,
          updatedBy: by,
        })
        .where(
          and(
            eq(units.id, id),
            eq(units.tenantId, tenantId),
            isNotNull(units.parentId),
            or(...changes),
          ),
        )
        .returning({ id: units.id })

      return written.length > 0
    },
  }
}
