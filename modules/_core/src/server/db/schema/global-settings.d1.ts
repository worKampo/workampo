import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { companies, users } from './global.d1'

// What worKampo's staff changed of the platform's settings (ADR-0109): each is declared in the code of its module, and
// with no row here it has the figure it has there. Gone with the company or the person it is about.
export const platformSettings = sqliteTable(
  'core_platform_setting',
  {
    id: text().primaryKey(),
    // As its module declares it: 'core.max-people'.
    key: text().notNull(),
    // Whom it is for: neither, everyone; one of them, that company or person; both, that person in that company.
    tenantId: text().references(() => companies.id, { onDelete: 'cascade' }),
    userId: text().references(() => users.id, { onDelete: 'cascade' }),
    // Null is no limit.
    value: text(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    updatedBy: text().notNull(),
    // One more with each change of the row: a change made on an older one is refused.
    version: integer().notNull().default(1),
  },
  // One row for each of them. SQLite takes two nulls as different, so each kind has its own index.
  (table) => [
    uniqueIndex('uq_core_platform_setting__key')
      .on(table.key)
      .where(sql`${table.tenantId} IS NULL AND ${table.userId} IS NULL`),
    uniqueIndex('uq_core_platform_setting__tenant_id_key')
      .on(table.tenantId, table.key)
      .where(sql`${table.userId} IS NULL`),
    uniqueIndex('uq_core_platform_setting__user_id_key')
      .on(table.userId, table.key)
      .where(sql`${table.tenantId} IS NULL`),
    uniqueIndex('uq_core_platform_setting__tenant_id_user_id_key').on(
      table.tenantId,
      table.userId,
      table.key,
    ),
    // For the foreign key: deleting a person finds theirs in every company, which the partial one above leaves out.
    index('idx_core_platform_setting__user_id').on(table.userId),
  ],
)
