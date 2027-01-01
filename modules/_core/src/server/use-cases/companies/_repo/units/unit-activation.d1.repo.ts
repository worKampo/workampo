import { and, eq, isNotNull, sql } from 'drizzle-orm'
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

// Turning units off and on. The tree keeps one invariant: an active unit has every unit above it active. Each
// write checks, inside its own statement, what keeps it, so a concurrent move, deactivation or reactivation
// makes it write nothing instead of leaving a unit on under one that is off. Every query stays inside the
// one company, and leaves its entry in the history, with who loses or gains their only access by it.
export async function unitActivationRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Turns off the unit and every unit inside it, in one statement, by path prefix (never LIKE: a unit
    // code holds characters it reads as patterns), only while the unit is still at the path read, is not
    // the root and the units on in its branch are exactly `unitIds`, those the caller checked. Those already
    // off are not written. True when something was turned off.
    deactivate: async ({
      tenantId,
      unit,
      unitIds,
      consequences,
      at,
      by,
    }: {
      tenantId: string
      unit: { id: string; path: string }
      unitIds: readonly string[]
      consequences: readonly AuditConsequence[]
      at: string
      by: AuditActor
    }) => {
      const where = and(
        eq(units.tenantId, tenantId),
        eq(units.isActive, true),
        sql`substr(${units.path}, 1, length(${unit.path})) = ${unit.path}`,
        sql`EXISTS (SELECT 1 FROM core_unit u WHERE u.id = ${unit.id} AND u.tenant_id = ${tenantId} AND u.path = ${unit.path} AND u.parent_id IS NOT NULL)`,
        activeSetIs({ tenantId, path: unit.path, side: 'inside' }, unitIds),
      )
      const written = await writeWithHistory(db, {
        change: [
          db
            .update(units)
            .set({
              isActive: false,
              version: nextVersion(units.version),
              updatedAt: at,
              updatedBy: by.userId,
            })
            .where(where)
            .returning({ id: units.id }),
        ],
        entries: [
          {
            tenantId,
            event: coreAuditEvents['core.units.deactivated'],
            targetId: unit.id,
            changes: [{ field: 'status', type: 'status', before: 'active', after: 'inactive' }],
            consequences,
            units: { direct: unitIds, above: pathIds(unit.path) },
            when: rowExists(units, where),
            by,
            at,
          },
        ],
      })

      return written.length > 0
    },

    // Turns on only the unit, never the root, and only while the unit above it is on: that check is in
    // the write itself, so a deactivation arriving first leaves it off. True when it was turned on.
    reactivate: async ({
      tenantId,
      unit,
      consequences,
      at,
      by,
    }: {
      tenantId: string
      unit: { id: string; path: string }
      consequences: readonly AuditConsequence[]
      at: string
      by: AuditActor
    }) => {
      const where = and(
        eq(units.id, unit.id),
        eq(units.tenantId, tenantId),
        eq(units.path, unit.path),
        eq(units.isActive, false),
        isNotNull(units.parentId),
        sql`EXISTS (SELECT 1 FROM core_unit p WHERE p.id = core_unit.parent_id AND p.tenant_id = ${tenantId} AND p.is_active = 1)`,
      )
      const written = await writeWithHistory(db, {
        change: [
          db
            .update(units)
            .set({
              isActive: true,
              version: nextVersion(units.version),
              updatedAt: at,
              updatedBy: by.userId,
            })
            .where(where)
            .returning({ id: units.id }),
        ],
        entries: [
          {
            tenantId,
            event: coreAuditEvents['core.units.reactivated'],
            targetId: unit.id,
            changes: [{ field: 'status', type: 'status', before: 'inactive', after: 'active' }],
            consequences,
            units: { direct: [unit.id], above: pathIds(unit.path) },
            when: rowExists(units, where),
            by,
            at,
          },
        ],
      })

      return written.length > 0
    },
  }
}
