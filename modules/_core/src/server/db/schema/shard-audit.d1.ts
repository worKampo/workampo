import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// The history of the company: append-only, written only by audit-event.d1.repo.ts in the batch of each
// change. Every module's events, told apart by the prefix of `action`. Ids only for people: their user id.

// The order of the writes is each row's implicit `rowid`, which `isLastChange` reads: whatever copies the rows (a
// rebuild of the table, a company that moves to another shard) inserts them in that order.
export const auditEvents = sqliteTable(
  'core_audit_event',
  {
    id: text().primaryKey(),
    tenantId: text().notNull(),
    // The user id of who made the change.
    actorId: text().notNull(),
    // `<module>.<resource>.<event>`, declared in the module's module.ts.
    action: text().notNull(),
    targetType: text({ enum: ['company', 'unit', 'member'] }).notNull(),
    // The company's id, the unit's, or the user id of a person: their member row is deleted when they leave.
    // Someone only invited has no user: it is the id of their invitation.
    targetId: text().notNull(),
    // JSON of the domain's `auditChanges` and `auditConsequences`.
    changes: text().notNull().default('[]'),
    consequences: text().notNull().default('[]'),
    // Joins the entries one request wrote.
    requestId: text().notNull(),
    createdAt: text().notNull(),
    // The entry this one undid (#662). Null in every other.
    undoesId: text(),
  },
  (table) => [
    index('idx_core_audit_event__tenant_id_created_at').on(
      table.tenantId,
      table.createdAt,
      table.id,
    ),
    index('idx_core_audit_event__tenant_id_actor_id_created_at').on(
      table.tenantId,
      table.actorId,
      table.createdAt,
      table.id,
    ),
    index('idx_core_audit_event__tenant_id_target_id_created_at').on(
      table.tenantId,
      table.targetId,
      table.createdAt,
      table.id,
    ),
    index('idx_core_audit_event__tenant_id_action_created_at').on(
      table.tenantId,
      table.action,
      table.createdAt,
      table.id,
    ),
    index('idx_core_audit_event__tenant_id_request_id').on(table.tenantId, table.requestId),
    check(
      'core_audit_event_target_type',
      sql`${table.targetType} IN ('company', 'unit', 'member')`,
    ),
    check('core_audit_event_action', sql`${table.action} LIKE '%.%.%'`),
  ],
)

// The units an entry touches and every unit above them at that moment, with their names then: where it
// happened and which units it is found by, also after the tree changes.
export const auditEventUnits = sqliteTable(
  'core_audit_event_unit',
  {
    eventId: text()
      .notNull()
      .references(() => auditEvents.id),
    tenantId: text().notNull(),
    unitId: text().notNull(),
    unitName: text(),
    // False for a unit above one the entry touches.
    isDirect: integer({ mode: 'boolean' }).notNull(),
    createdAt: text().notNull(),
    // `core_unit.path` as the change left it. Null in the entries written before #646.
    unitPath: text(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.unitId] }),
    index('idx_core_audit_event_unit__tenant_id_unit_id_created_at').on(
      table.tenantId,
      table.unitId,
      table.createdAt,
      table.eventId,
    ),
  ],
)
