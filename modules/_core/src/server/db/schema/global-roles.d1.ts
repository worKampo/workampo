import { sql } from 'drizzle-orm'
import { check, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// The system roles and what each grants, in DB_GLOBAL (ADR-0072 point 5, decision 1 of #74). An access in the
// shard names its role by key. The owner has no permission rows: it holds every action by a rule in code.

export const roles = sqliteTable(
  'core_role',
  {
    key: text({ enum: ['owner', 'admin', 'member', 'viewer'] }).primaryKey(),
    createdAt: text().notNull(),
  },
  (table) => [check('core_role_key', sql`${table.key} IN ('owner', 'admin', 'member', 'viewer')`)],
)

// One row per role and action it grants. Only core actions for now (ADR-0097 point 10: the module prefix).
export const rolePermissions = sqliteTable(
  'core_role_permission',
  {
    roleKey: text()
      .notNull()
      .references(() => roles.key),
    actionKey: text().notNull(),
    createdAt: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.roleKey, table.actionKey] }),
    check('core_role_permission_action_key', sql`${table.actionKey} GLOB 'core.*'`),
  ],
)
