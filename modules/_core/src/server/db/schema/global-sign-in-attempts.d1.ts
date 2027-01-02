import { sql } from 'drizzle-orm'
import { check, index, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './global.d1'

// Each code an account asks for and each time it enters, kept 30 days for who gives support (#849).
export const signInAttempts = sqliteTable(
  'core_user_sign_in_attempt',
  {
    id: text().primaryKey(),
    // An account that is deleted takes its attempts along.
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    method: text({ enum: ['code', 'google'] }).notNull(),
    // A code that expires stays pending: its date says it.
    status: text({ enum: ['pending', 'failed', 'entered'] }).notNull(),
    // From where, as far as it is known. Never the IP.
    browser: text(),
    os: text(),
    city: text(),
    createdAt: text().notNull(),
  },
  (table) => [
    index('idx_core_user_sign_in_attempt__user_id_created_at').on(table.userId, table.createdAt),
    index('idx_core_user_sign_in_attempt__created_at').on(table.createdAt),
    check('core_user_sign_in_attempt_method', sql`${table.method} IN ('code', 'google')`),
    check(
      'core_user_sign_in_attempt_status',
      sql`${table.status} IN ('pending', 'failed', 'entered')`,
    ),
  ],
)
