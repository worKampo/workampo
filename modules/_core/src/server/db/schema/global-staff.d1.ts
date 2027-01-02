import { sql } from 'drizzle-orm'
import { check, index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './global.d1'

// worKampo's team and its backoffice sessions, in DB_GLOBAL: they belong to no company (ADR-0088).

export const staff = sqliteTable(
  'core_staff',
  {
    id: text().primaryKey(),
    // Null until the person enters for the first time.
    userId: text().references(() => users.id),
    // Who is expected, lowercase, only until they enter: an account is never linked by its email alone
    // (ADR-0100), so the first verified sign-in with this email gives the row its user.
    pendingEmail: text(),
    role: text({ enum: ['owner', 'admin', 'support'] }).notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_staff__user_id').on(table.userId),
    uniqueIndex('uq_core_staff__pending_email').on(table.pendingEmail),
    // One Owner per environment.
    uniqueIndex('uq_core_staff__role').on(table.role).where(sql`${table.role} = 'owner'`),
    check('core_staff_role', sql`${table.role} IN ('owner', 'admin', 'support')`),
    check('core_staff_user_id', sql`(${table.userId} IS NULL) <> (${table.pendingEmail} IS NULL)`),
  ],
)

// Apart from core_user_session, so a session of the app opens nothing here nor the other way round.
export const staffSessions = sqliteTable(
  'core_staff_session',
  {
    id: text().primaryKey(),
    // Who leaves the team takes their sessions along: coming back never revives one.
    staffId: text()
      .notNull()
      .references(() => staff.id, { onDelete: 'cascade' }),
    // SHA-256 hex of the cookie token: a copy of the database holds no usable session.
    tokenHash: text().notNull(),
    createdAt: text().notNull(),
    expiresAt: text().notNull(),
    revokedAt: text(),
  },
  (table) => [
    uniqueIndex('uq_core_staff_session__token_hash').on(table.tokenHash),
    index('idx_core_staff_session__staff_id').on(table.staffId),
  ],
)
