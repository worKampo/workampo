import { sql } from 'drizzle-orm'
import { check, index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { companies, users } from './global.d1'

// What a company or a person asks worKampo for, and the answer (ADR-0109): one table for every kind of request. Gone
// with the company or the person it is for.
export const requests = sqliteTable(
  'core_request',
  {
    id: text().primaryKey(),
    kind: text({ enum: ['limit'] }).notNull(),
    // What it is about, by its kind: of a limit, its key.
    subject: text().notNull(),
    // Whom it is for: a company or a person, never both.
    tenantId: text().references(() => companies.id, { onDelete: 'cascade' }),
    userId: text().references(() => users.id, { onDelete: 'cascade' }),
    requestedBy: text().notNull(),
    // What they ask for, and what they had when they asked or, once declined, when it was answered.
    asked: text().notNull(),
    had: text().notNull(),
    purpose: text(),
    status: text({ enum: ['waiting', 'granted', 'declined'] }).notNull(),
    // What they read when it is declined, until the limit changes.
    answer: text(),
    createdAt: text().notNull(),
    answeredAt: text(),
    answeredBy: text(),
  },
  (table) => [
    check('core_request_kind', sql`${table.kind} IN ('limit')`),
    check('core_request_status', sql`${table.status} IN ('waiting', 'granted', 'declined')`),
    check('core_request_user_id', sql`(${table.tenantId} IS NULL) <> (${table.userId} IS NULL)`),
    // One waiting at a time for each thing.
    uniqueIndex('uq_core_request__tenant_id_kind_subject')
      .on(table.tenantId, table.kind, table.subject)
      .where(sql`${table.status} = 'waiting' AND ${table.tenantId} IS NOT NULL`),
    uniqueIndex('uq_core_request__user_id_kind_subject')
      .on(table.userId, table.kind, table.subject)
      .where(sql`${table.status} = 'waiting' AND ${table.userId} IS NOT NULL`),
    index('idx_core_request__tenant_id_created_at').on(table.tenantId, table.createdAt),
    index('idx_core_request__user_id_created_at').on(table.userId, table.createdAt),
  ],
)
