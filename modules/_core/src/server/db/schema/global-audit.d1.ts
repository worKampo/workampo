import { sql } from 'drizzle-orm'
import { check, index, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// What support does in a company (ADR-0098): the only entries of a company's history kept out
// of its shard. The same shape as the shard's, plus the reason, which only the backoffice shows.
export const supportAuditEvents = sqliteTable(
  'core_audit_event_support',
  {
    id: text().primaryKey(),
    tenantId: text().notNull(),
    // The user id of the staff member.
    actorId: text().notNull(),
    action: text().notNull(),
    targetType: text({ enum: ['company', 'unit', 'member'] }).notNull(),
    targetId: text().notNull(),
    changes: text().notNull().default('[]'),
    consequences: text().notNull().default('[]'),
    reason: text(),
    requestId: text().notNull(),
    createdAt: text().notNull(),
  },
  (table) => [
    index('idx_core_audit_event_support__tenant_id_created_at').on(
      table.tenantId,
      table.createdAt,
      table.id,
    ),
    check(
      'core_audit_event_support_target_type',
      sql`${table.targetType} IN ('company', 'unit', 'member')`,
    ),
    check('core_audit_event_support_action', sql`${table.action} LIKE '%.%.%'`),
  ],
)

// What worKampo's team does that is about no company (ADR-0050): what it changes of a person, or for everyone. What it
// does in a company goes in the table above.
export const staffAuditEvents = sqliteTable(
  'core_audit_event_staff',
  {
    id: text().primaryKey(),
    // The user id of the staff member.
    actorId: text().notNull(),
    action: text().notNull(),
    // No CHECK: what else the team does adds its own, and changing one rebuilds the table.
    targetType: text({ enum: ['user', 'setting'] }).notNull(),
    // The user id of a person, or the key of a setting for everyone.
    targetId: text().notNull(),
    changes: text().notNull().default('[]'),
    reason: text(),
    requestId: text().notNull(),
    createdAt: text().notNull(),
  },
  (table) => [
    index('idx_core_audit_event_staff__target_id_created_at').on(
      table.targetId,
      table.createdAt,
      table.id,
    ),
    check('core_audit_event_staff_action', sql`${table.action} LIKE '%.%.%'`),
  ],
)
