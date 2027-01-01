import { and, eq, isNotNull, ne, sql } from 'drizzle-orm'
import type { AuditConsequence } from '#domain/_shared/audit-entry/audit-entry'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreAuditEvents } from '#module'
import { units } from '#server/db/schema/shard.d1'
import {
  type AuditActor,
  rowExists,
  writeWithHistory,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { nextVersion } from '../../../_shared/_repo/row-version.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import { activeSetIs } from './unit-active-set.d1.repo'

type Place = { id: string; path: string }

// The write that moves a unit with its branch, with its entry in the history. It checks, inside its own
// statements, that the paths it read are still the tree's and that no sibling holds the unit's name, so a
// concurrent move, deactivation, rename or creation makes it write nothing instead of leaving a cycle, a stale path
// or two siblings with one name. Every query stays inside the one company.
export async function unitPlacementRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Moves a unit other than the root, with its branch, under `target`, in one batch whose statements check what
    // was read themselves: the first writes the unit's new parent and path only while the unit and the target are
    // at the paths read, the target is active, outside the branch, not its parent and holds no unit with the unit's
    // name, and the units on at or above the unit are `unitOn`, those its effect counted; the second rewrites the
    // paths of the rest of the branch only once the unit moved, with their version as it was: nobody changed them. False when nothing was written: a change won.
    move: async ({
      tenantId,
      unit,
      target,
      consequences,
      at,
      by,
    }: {
      tenantId: string
      unit: Place & { unitOn: readonly string[] }
      target: Place
      consequences: readonly AuditConsequence[]
      at: string
      by: AuditActor
    }) => {
      const newPath = `${target.path}${unit.id}/`
      const movable = and(
        eq(units.id, unit.id),
        eq(units.tenantId, tenantId),
        eq(units.path, unit.path),
        isNotNull(units.parentId),
        ne(units.parentId, target.id),
        sql`substr(${target.path}, 1, length(${unit.path})) <> ${unit.path}`,
        sql`EXISTS (SELECT 1 FROM core_unit t WHERE t.id = ${target.id} AND t.tenant_id = ${tenantId} AND t.path = ${target.path} AND t.is_active = 1)`,
        sql`NOT EXISTS (SELECT 1 FROM core_unit s WHERE s.tenant_id = ${tenantId} AND s.parent_id = ${target.id} AND s.id <> core_unit.id AND s.name_key = core_unit.name_key)`,
        activeSetIs({ tenantId, path: unit.path, side: 'above' }, unit.unitOn),
      )
      const oldAbove = pathIds(unit.path).slice(0, -1)
      const change = [
        db
          .update(units)
          .set({
            parentId: target.id,
            path: newPath,
            version: nextVersion(units.version),
            updatedAt: at,
            updatedBy: by.userId,
          })
          .where(movable)
          .returning({ id: units.id }),
        db
          .update(units)
          .set({
            path: sql`${newPath} || substr(${units.path}, length(${unit.path}) + 1)`,
            updatedAt: at,
            updatedBy: by.userId,
          })
          .where(
            and(
              eq(units.tenantId, tenantId),
              // The same place: the first wrote nothing, and the unit already sits at the "new" one.
              sql`${newPath} <> ${unit.path}`,
              sql`substr(${units.path}, 1, length(${unit.path})) = ${unit.path}`,
              sql`EXISTS (SELECT 1 FROM core_unit u WHERE u.id = ${unit.id} AND u.tenant_id = ${tenantId} AND u.parent_id = ${target.id} AND u.path = ${newPath})`,
              sql`EXISTS (SELECT 1 FROM core_unit t WHERE t.id = ${target.id} AND t.tenant_id = ${tenantId} AND t.path = ${target.path})`,
            ),
          ),
      ] as const
      const moved = await writeWithHistory(db, {
        change,
        entries: [
          {
            tenantId,
            event: coreAuditEvents['core.units.moved'],
            targetId: unit.id,
            changes: [
              { field: 'parent', type: 'unit', before: oldAbove.at(-1) ?? null, after: target.id },
            ],
            consequences,
            units: { direct: [unit.id], above: [...oldAbove, ...pathIds(target.path)] },
            when: rowExists(units, movable),
            by,
            at,
          },
        ],
      })

      return moved.length > 0
    },
  }
}
