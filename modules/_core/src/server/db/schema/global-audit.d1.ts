import { sql } from 'drizzle-orm'
import { check, index, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// What support does in a company (#75, agreement 7 of PRD #71): the only entries of a company's history kept out
// of its shard. The same shape as the shard's, plus the reason, which only the backoffice shows.
export const supportAuditEvents = sqliteTable(
  'core_audit_events',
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
    index('idx_core_audit_events__tenant_id_created_at').on(
      table.tenantId,
      table.createdAt,
      table.id,
    ),
    check('audit_events_target_type', sql`${table.targetType} IN ('company', 'unit', 'member')`),
    check('audit_events_action', sql`${table.action} LIKE '%.%.%'`),
  ],
)
