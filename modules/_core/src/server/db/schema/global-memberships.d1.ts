import { sql } from 'drizzle-orm'
import { check, index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { companies, users } from './global.d1'

// Who belongs to which company, in DB_GLOBAL.

// Legacy: replaced by `memberships` here and `members` in the shard (ADR-0095). Still written at
// creation and read by nothing (ADR-0033 Expand); the Contract step drops it.
export const legacyMembers = sqliteTable(
  'core_members',
  {
    id: text().primaryKey(),
    tenantId: text()
      .notNull()
      .references(() => companies.id),
    userId: text()
      .notNull()
      .references(() => users.id),
    status: text({ enum: ['active', 'suspended', 'leaving'] }).notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    updatedBy: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_members__tenant_id_user_id').on(table.tenantId, table.userId),
    index('idx_core_members__user_id').on(table.userId),
    check('members_status', sql`${table.status} IN ('active', 'suspended', 'leaving')`),
  ],
)

// The index of which companies a person can enter, and as what. The id is the shard member's id.
// Status and main role are copies; the shard's `core_member` and `core_member_access` are the source.
export const memberships = sqliteTable(
  'core_user_membership',
  {
    id: text().primaryKey(),
    tenantId: text()
      .notNull()
      .references(() => companies.id),
    userId: text()
      .notNull()
      .references(() => users.id),
    status: text({ enum: ['active', 'suspended', 'leaving'] }).notNull(),
    // The strongest role of the member's assignments; null while they have none.
    mainRole: text({ enum: ['owner', 'admin', 'member', 'viewer'] }),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    updatedBy: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_user_membership__tenant_id_user_id').on(table.tenantId, table.userId),
    index('idx_core_user_membership__user_id').on(table.userId),
    check('memberships_status', sql`${table.status} IN ('active', 'suspended', 'leaving')`),
    check(
      'memberships_main_role',
      sql`${table.mainRole} IN ('owner', 'admin', 'member', 'viewer')`,
    ),
  ],
)
