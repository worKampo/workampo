import { newId } from '@workampo/server/crypto/uuid'
import { and, eq, isNotNull, ne, sql } from 'drizzle-orm'
import { newAltKey } from '#domain/_shared/alt-key/alt-key'
import { nameKey } from '#domain/companies/units/unit-name/unit-name'
import { units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import { activeSetIs } from './unit-active-set.d1.repo'

// A new code collides once in millions; past this many draws something else is wrong.
const CODE_ATTEMPTS = 5

type Place = { id: string; path: string }

// Why an insert wrote nothing: the parent moved or went off, another unit took the key, or a sibling
// holds the name.
export type CreateRefusal = 'parent' | 'key' | 'name'

// The writes that put a unit somewhere in the tree. Each checks, inside its own statements, that the
// paths it read are still the tree's and that no sibling holds the unit's name, so a concurrent move,
// deactivation, rename or creation makes it write nothing instead of leaving a cycle, a stale path or
// two siblings with one name. Every query stays inside the one company.
export async function unitPlacementRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  // The unit is still where it was read and active: nothing moved or deactivated it since.
  const isStillAt = async (tenantId: string, unit: Place) =>
    (await db
      .select({ id: units.id })
      .from(units)
      .where(
        and(
          eq(units.id, unit.id),
          eq(units.tenantId, tenantId),
          eq(units.path, unit.path),
          eq(units.isActive, true),
        ),
      )
      .get()) !== undefined

  // A unit of the company was already created with the key; never with none.
  const isKeyTaken = async (tenantId: string, key: string | null) =>
    key !== null &&
    (await db
      .select({ id: units.id })
      .from(units)
      .where(and(eq(units.tenantId, tenantId), eq(units.idempotencyKey, key)))
      .get()) !== undefined

  // A unit under `parentId`, active or not, holds the name as siblings compare it.
  const isNameTaken = async (
    tenantId: string,
    { parentId, key }: { parentId: string; key: string },
  ) =>
    (await db
      .select({ id: units.id })
      .from(units)
      .where(
        and(eq(units.tenantId, tenantId), eq(units.parentId, parentId), eq(units.nameKey, key)),
      )
      .get()) !== undefined

  // Why an insert under `parent` wrote nothing; undefined when only its code was taken.
  const refusalOf = async ({
    tenantId,
    parent,
    idempotencyKey,
    key,
  }: {
    tenantId: string
    parent: Place
    idempotencyKey: string | null
    key: string
  }): Promise<CreateRefusal | undefined> => {
    if (await isKeyTaken(tenantId, idempotencyKey)) return 'key'
    if (!(await isStillAt(tenantId, parent))) return 'parent'
    if (await isNameTaken(tenantId, { parentId: parent.id, key })) return 'name'
    return undefined
  }

  return {
    // A new active unit under `parent`, only while the parent is still at the path read and active,
    // no unit under it, active or not, holds the name, with a code no other unit of the company has
    // and, given one, an Idempotency-Key no other unit of the company was created with: the insert
    // checks all four itself, so a concurrent move, deactivation, sibling, code or request with the
    // same key cannot slip in between. Refused, with the reason, when it wrote nothing.
    create: async ({
      tenantId,
      parent,
      name,
      kind,
      at,
      by,
      request,
    }: {
      tenantId: string
      parent: Place
      name: string
      kind: string
      at: string
      by: string
      request?: { idempotencyKey: string; bodyHash: string }
    }) => {
      const idempotencyKey = request?.idempotencyKey ?? null
      const bodyHash = request?.bodyHash ?? null
      const key = nameKey(name)
      for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
        const id = newId()
        const altKey = newAltKey()
        const path = `${parent.path}${id}/`
        const inserted = await db.all<{ id: string }>(
          sql`INSERT INTO core_units (id, tenant_id, parent_id, name, kind, path, is_active, created_at, updated_at, updated_by, alt_key, idempotency_key, body_hash, name_key)
            SELECT ${id}, ${tenantId}, ${parent.id}, ${name}, ${kind}, ${path}, 1, ${at}, ${at}, ${by}, ${altKey}, ${idempotencyKey}, ${bodyHash}, ${key}
            WHERE EXISTS (SELECT 1 FROM core_units p WHERE p.id = ${parent.id} AND p.tenant_id = ${tenantId} AND p.path = ${parent.path} AND p.is_active = 1)
              AND NOT EXISTS (SELECT 1 FROM core_units s WHERE s.tenant_id = ${tenantId} AND s.parent_id = ${parent.id} AND s.name_key = ${key})
              AND NOT EXISTS (SELECT 1 FROM core_units c WHERE c.tenant_id = ${tenantId} AND c.alt_key = ${altKey})
              AND NOT EXISTS (SELECT 1 FROM core_units k WHERE k.tenant_id = ${tenantId} AND k.idempotency_key = ${idempotencyKey})
            RETURNING id`,
        )
        if (inserted.length)
          return {
            ok: true as const,
            unit: {
              id,
              parentId: parent.id,
              name,
              kind,
              altKey,
              path,
              isActive: true,
              logoKey: null,
            },
          }
        const reason = await refusalOf({ tenantId, parent, idempotencyKey, key })
        // None of them: the code was taken, and another is drawn.
        if (reason) return { ok: false as const, reason }
      }

      throw new Error(`No free unit code after ${CODE_ATTEMPTS} attempts`)
    },

    // Moves a unit other than the root, with its branch, under `target`, in one batch whose statements check what
    // was read themselves: the first writes the unit's new parent and path only while the unit and the target are
    // at the paths read, the target is active, outside the branch, not its parent and holds no unit with the unit's
    // name, and the units on at or above the unit are `unitOn`, those its effect counted; the second rewrites the
    // paths of the rest of the branch only once the unit moved. False when nothing was written: a change won.
    move: async ({
      tenantId,
      unit,
      target,
      at,
      by,
    }: {
      tenantId: string
      unit: Place & { unitOn: readonly string[] }
      target: Place
      at: string
      by: string
    }) => {
      const newPath = `${target.path}${unit.id}/`
      const [moved] = await db.batch([
        db
          .update(units)
          .set({ parentId: target.id, path: newPath, updatedAt: at, updatedBy: by })
          .where(
            and(
              eq(units.id, unit.id),
              eq(units.tenantId, tenantId),
              eq(units.path, unit.path),
              isNotNull(units.parentId),
              ne(units.parentId, target.id),
              sql`substr(${target.path}, 1, length(${unit.path})) <> ${unit.path}`,
              sql`EXISTS (SELECT 1 FROM core_units t WHERE t.id = ${target.id} AND t.tenant_id = ${tenantId} AND t.path = ${target.path} AND t.is_active = 1)`,
              sql`NOT EXISTS (SELECT 1 FROM core_units s WHERE s.tenant_id = ${tenantId} AND s.parent_id = ${target.id} AND s.id <> core_units.id AND s.name_key = core_units.name_key)`,
              activeSetIs({ tenantId, path: unit.path, side: 'above' }, unit.unitOn),
            ),
          )
          .returning({ id: units.id }),
        db
          .update(units)
          .set({
            path: sql`${newPath} || substr(${units.path}, length(${unit.path}) + 1)`,
            updatedAt: at,
            updatedBy: by,
          })
          .where(
            and(
              eq(units.tenantId, tenantId),
              // The same place: the first wrote nothing, and the unit already sits at the "new" one.
              sql`${newPath} <> ${unit.path}`,
              sql`substr(${units.path}, 1, length(${unit.path})) = ${unit.path}`,
              sql`EXISTS (SELECT 1 FROM core_units u WHERE u.id = ${unit.id} AND u.tenant_id = ${tenantId} AND u.parent_id = ${target.id} AND u.path = ${newPath})`,
              sql`EXISTS (SELECT 1 FROM core_units t WHERE t.id = ${target.id} AND t.tenant_id = ${tenantId} AND t.path = ${target.path})`,
            ),
          ),
      ])

      return moved.length > 0
    },
  }
}
