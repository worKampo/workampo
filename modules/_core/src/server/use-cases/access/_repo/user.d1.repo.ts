import type { Language } from '@workampo/i18n'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { eq, sql } from 'drizzle-orm'
import { users } from '#server/db/schema/global.d1'

// Writes come back unawaited so a use case can put them in one batch() with other writes.
export function userRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)
  const account = {
    id: users.id,
    email: users.email,
    name: users.name,
    language: users.language,
    altKey: users.altKey,
  }

  return {
    findByEmail: (email: string) =>
      db
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.email, email))
        .get(),

    isAltKeyTaken: async (altKey: string) =>
      (await db.select({ id: users.id }).from(users).where(eq(users.altKey, altKey)).get()) !==
      undefined,

    findById: (id: string) => db.select(account).from(users).where(eq(users.id, id)).get(),

    // The date always moves on, a millisecond at least: the copies of the person in their companies take only a newer
    // one, so of two changes at once the one written last would never reach them with the date of the other.
    update: ({
      id,
      fields,
      updatedAt,
    }: {
      id: string
      fields: { name?: string; language?: Language }
      updatedAt: string
    }) =>
      db
        .update(users)
        .set({
          ...fields,
          updatedAt: sql`max(strftime('%Y-%m-%dT%H:%M:%fZ', ${users.updatedAt}, '+0.001 seconds'), ${updatedAt})`,
        })
        .where(eq(users.id, id))
        .returning(account)
        .get(),

    create: (user: typeof users.$inferInsert) => db.insert(users).values(user),

    changeEmail: ({ id, email, updatedAt }: { id: string; email: string; updatedAt: string }) =>
      db.update(users).set({ email, updatedAt }).where(eq(users.id, id)),
  }
}
