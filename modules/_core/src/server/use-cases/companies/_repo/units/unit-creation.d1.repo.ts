import { newId } from '@workampo/server/crypto/uuid'
import { and, eq, sql } from 'drizzle-orm'
import { newAltKey } from '#domain/_shared/alt-key/alt-key'
import { nameKey } from '#domain/companies/units/unit-name/unit-name'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreAuditEvents } from '#module'
import { units } from '#server/db/schema/shard.d1'
import {
  type AuditActor,
  selectRow,
  writeWithHistory,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// A new code collides once in millions; past this many draws something else is wrong.
const CODE_ATTEMPTS = 5

type Place = { id: string; path: string }

// Why an insert wrote nothing: the parent moved or went off, another unit took the key, or a sibling
// holds the name.
export type CreateRefusal = 'parent' | 'key' | 'name'

// The write that puts a new unit in the tree, with its entry in the history. It checks, inside its own
// statement, that the parent is still where it was read and that no sibling holds the name, so a concurrent move,
// deactivation, rename or creation makes it write nothing instead of leaving a stale path or two siblings with one
// name. Every query stays inside the one company.
export async function unitCreationRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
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
      by: AuditActor
      request?: { idempotencyKey: string; bodyHash: string }
    }) => {
      const idempotencyKey = request?.idempotencyKey ?? null
      const bodyHash = request?.bodyHash ?? null
      const key = nameKey(name)
      for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
        const id = newId()
        const altKey = newAltKey()
        const path = `${parent.path}${id}/`
        const free = sql`EXISTS (SELECT 1 FROM core_unit p WHERE p.id = ${parent.id} AND p.tenant_id = ${tenantId} AND p.path = ${parent.path} AND p.is_active = 1)
          AND NOT EXISTS (SELECT 1 FROM core_unit s WHERE s.tenant_id = ${tenantId} AND s.parent_id = ${parent.id} AND s.name_key = ${key})
          AND NOT EXISTS (SELECT 1 FROM core_unit c WHERE c.tenant_id = ${tenantId} AND c.alt_key = ${altKey})
          AND NOT EXISTS (SELECT 1 FROM core_unit k WHERE k.tenant_id = ${tenantId} AND k.idempotency_key = ${idempotencyKey})`
        const row = selectRow(units, {
          id,
          tenantId,
          parentId: parent.id,
          name,
          kind,
          path,
          attributes: '{}',
          isActive: 1,
          createdAt: at,
          updatedAt: at,
          updatedBy: by.userId,
          altKey,
          idempotencyKey,
          bodyHash,
          nameKey: key,
          logoKey: null,
          copiedAt: null,
          version: 1,
        })
        const inserted = await writeWithHistory(db, {
          change: [db.insert(units).select(sql`${row} WHERE ${free}`).returning({ id: units.id })],
          entries: [
            {
              tenantId,
              event: coreAuditEvents['core.units.created'],
              targetId: id,
              changes: [
                { field: 'name', type: 'text', before: null, after: name },
                { field: 'kind', type: 'text', before: null, after: kind },
                { field: 'parent', type: 'unit', before: null, after: parent.id },
              ],
              consequences: [],
              units: { direct: [id], above: pathIds(parent.path) },
              when: free,
              by,
              at,
            },
          ],
        })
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
              version: 1,
            },
          }
        const reason = await refusalOf({ tenantId, parent, idempotencyKey, key })
        // None of them: the code was taken, and another is drawn.
        if (reason) return { ok: false as const, reason }
      }

      throw new Error(`No free unit code after ${CODE_ATTEMPTS} attempts`)
    },
  }
}
