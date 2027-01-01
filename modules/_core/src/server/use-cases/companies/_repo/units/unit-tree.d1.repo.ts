import { newId } from '@workampo/server/crypto/uuid'
import { and, asc, eq, isNotNull, ne, or, sql } from 'drizzle-orm'
import { nameKey } from '#domain/companies/units/unit-name/unit-name'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreAuditEvents } from '#module'
import { units } from '#server/db/schema/shard.d1'
import {
  type AuditActor,
  isLastChange,
  type PastChange,
  rowExists,
  writeTellingEntries,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { isVersion, nextVersion } from '../../../_shared/_repo/row-version.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

type CreationKey = { tenantId: string; idempotencyKey: string }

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
  version: units.version,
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
  const createdWithQuery = ({ tenantId, idempotencyKey }: CreationKey) =>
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
    createdWith: async (key: CreationKey) => (await createdWithQuery(key))[0],

    // What a creation reads first, in one batch: the unit an Idempotency-Key already created (with the hash of
    // the body that created it), the parent, and the units right under it.
    placeIn: async ({ tenantId, idempotencyKey, parentId }: CreationKey & { parentId: string }) => {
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
    // its version, at that one, and, given a name, no other unit under its parent, active or not, holds it. Each of the two that changes leaves
    // its own entry in the history, with the value it replaced: those entries, and none when nothing was
    // written, which says nothing of why. With `undoes`, the value goes back to what that change replaced, only while
    // it is still the last one of its datum and the value is still `held`, the one read: of two at once, one writes.
    update: async ({
      tenantId,
      unit,
      name,
      kind,
      at,
      by,
      undoes,
    }: {
      tenantId: string
      unit: { id: string; path: string; version?: number | undefined }
      name?: string
      kind?: string
      at: string
      by: AuditActor
      undoes?: (PastChange & { held: string | null }) | undefined
    }) => {
      const changes = [
        { field: 'name', after: name, column: units.name, event: 'core.units.renamed' },
        { field: 'kind', after: kind, column: units.kind, event: 'core.units.kind_changed' },
      ] as const
      const given = changes.flatMap(({ after, ...change }) =>
        after === undefined ? [] : [{ ...change, after, differs: ne(change.column, after) }],
      )
      if (!given.length) return []

      const allowed = and(
        eq(units.id, unit.id),
        eq(units.tenantId, tenantId),
        eq(units.path, unit.path),
        isVersion(units.version, unit.version),
        isNotNull(units.parentId),
        name === undefined
          ? undefined
          : sql`NOT EXISTS (SELECT 1 FROM core_unit s WHERE s.tenant_id = ${tenantId} AND s.parent_id = core_unit.parent_id AND s.id <> core_unit.id AND s.name_key = ${nameKey(name)})`,
      )
      // The entry goes in first, on the condition; the unit then only looks for it, being itself a later change.
      const undo = undoes && { id: newId(), isLast: isLastChange({ ...undoes, tenantId }) }
      const { written } = await writeTellingEntries(db, {
        change: [
          db
            .update(units)
            .set({
              ...(name !== undefined && { name, nameKey: nameKey(name) }),
              ...(kind !== undefined && { kind }),
              version: nextVersion(units.version),
              updatedAt: at,
              updatedBy: by.userId,
            })
            .where(
              and(
                allowed,
                or(...given.map(({ differs }) => differs)),
                undo &&
                  sql`EXISTS (SELECT 1 FROM core_audit_event e WHERE e.id = ${undo.id} AND e.tenant_id = ${tenantId})`,
              ),
            )
            .returning({ id: units.id }),
        ],
        entries: given.map(({ field, after, column, event, differs }) => ({
          ...(undo && { id: undo.id, undoesId: undoes?.id }),
          tenantId,
          event: coreAuditEvents[event],
          targetId: unit.id,
          changes: [
            {
              field,
              type: 'text',
              before: sql`(SELECT ${column} FROM ${units} WHERE ${units.id} = ${unit.id} AND ${units.tenantId} = ${tenantId})`,
              after,
            },
          ],
          consequences: [],
          units: { direct: [unit.id], above: pathIds(unit.path) },
          when: rowExists(
            units,
            and(
              allowed,
              differs,
              undo && and(undo.isLast, sql`${column} IS ${undoes?.held ?? null}`),
            ),
          ),
          by,
          at,
        })),
      })

      return written
    },
  }
}
