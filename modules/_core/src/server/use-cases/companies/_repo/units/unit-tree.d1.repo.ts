import { and, asc, eq, isNotNull, ne, or, sql } from 'drizzle-orm'
import { nameKey } from '#domain/companies/units/unit-name/unit-name'
import { units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// A unit as the units feature reads it; `parentId` null is the company's root.
export const UNIT = {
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
  const findQuery = ({ tenantId, id }: { tenantId: string; id: string }) =>
    db
      .select(UNIT)
      .from(units)
      .where(and(eq(units.id, id), eq(units.tenantId, tenantId)))
  const createdWithQuery = ({
    tenantId,
    idempotencyKey,
  }: {
    tenantId: string
    idempotencyKey: string
  }) =>
    db
      .select({ id: units.id, bodyHash: units.bodyHash })
      .from(units)
      .where(and(eq(units.tenantId, tenantId), eq(units.idempotencyKey, idempotencyKey)))
  const childrenQuery = ({ tenantId, parentId }: { tenantId: string; parentId: string }) =>
    db
      .select({ id: units.id, name: units.name, isActive: units.isActive })
      .from(units)
      .where(and(eq(units.tenantId, tenantId), eq(units.parentId, parentId)))

  return {
    // Every unit of the company, root included, by path.
    list: (tenantId: string) =>
      db
        .select(UNIT)
        .from(units)
        .where(eq(units.tenantId, tenantId))
        .orderBy(asc(units.path))
        .all(),

    find: async (unit: { tenantId: string; id: string }) => (await findQuery(unit))[0],

    // The unit created with an Idempotency-Key, and the hash of the body that created it.
    createdWith: async (key: { tenantId: string; idempotencyKey: string }) =>
      (await createdWithQuery(key))[0],

    // What a creation reads first, in one batch: the unit an Idempotency-Key already created (with the hash of
    // the body that created it), the parent, and the units right under it.
    placeIn: async ({
      tenantId,
      idempotencyKey,
      parentId,
    }: {
      tenantId: string
      idempotencyKey: string
      parentId: string
    }) => {
      const [[stored], [parent], siblings] = await db.batch([
        createdWithQuery({ tenantId, idempotencyKey }),
        findQuery({ tenantId, id: parentId }),
        childrenQuery({ tenantId, parentId }),
      ])

      return { stored, parent, siblings }
    },

    // The units right under a parent, for the check of a name among its siblings.
    children: (parent: { tenantId: string; parentId: string }) => childrenQuery(parent).all(),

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

    // Writes the name and the kind given of a unit other than the root, only when one of them changes,
    // the unit is still at the path read (so whoever was allowed to change it there still is) and, given
    // a name, no other unit under its parent, active or not, holds it. True when the row was written;
    // false says nothing of why.
    update: async ({
      tenantId,
      unit,
      name,
      kind,
      at,
      by,
    }: {
      tenantId: string
      unit: { id: string; path: string }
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
          ...(name !== undefined && { name, nameKey: nameKey(name) }),
          ...(kind !== undefined && { kind }),
          updatedAt: at,
          updatedBy: by,
        })
        .where(
          and(
            eq(units.id, unit.id),
            eq(units.tenantId, tenantId),
            eq(units.path, unit.path),
            isNotNull(units.parentId),
            or(...changes),
            name === undefined
              ? undefined
              : sql`NOT EXISTS (SELECT 1 FROM core_units s WHERE s.tenant_id = ${tenantId} AND s.parent_id = core_units.parent_id AND s.id <> core_units.id AND s.name_key = ${nameKey(name)})`,
          ),
        )
        .returning({ id: units.id })

      return written.length > 0
    },
  }
}
