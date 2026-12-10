import { globalDb } from '@workampo/server/db/d1-global-db'
import { companyContacts } from '#server/db/schema/global.d1'

// Writes come back unawaited so the company creation can put them in its batch().
export function companyContactRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    create: (contact: typeof companyContacts.$inferInsert) =>
      db.insert(companyContacts).values(contact),
  }
}
