import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq, isNull, or } from 'drizzle-orm'
import { users } from '#server/db/schema/global.d1'
import { staff } from '#server/db/schema/global-staff.d1'

export function staffRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    /** By the email of their account or, if they have never entered, by the one they are expected with. */
    findByEmail: (email: string) =>
      db
        .select({ id: staff.id, userId: staff.userId })
        .from(staff)
        .leftJoin(users, eq(users.id, staff.userId))
        .where(or(eq(staff.pendingEmail, email), eq(users.email, email)))
        .get(),

    /** Gives the row its account the first time; later it changes nothing. Unawaited, for a batch(). */
    join: ({ id, userId, updatedAt }: { id: string; userId: string; updatedAt: string }) =>
      db
        .update(staff)
        .set({ userId, pendingEmail: null, updatedAt })
        .where(and(eq(staff.id, id), isNull(staff.userId))),
  }
}
