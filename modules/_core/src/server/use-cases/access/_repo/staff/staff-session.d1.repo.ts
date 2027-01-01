import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { staff, staffSessions } from '#server/db/schema/global-staff.d1'

// Writes are returned unawaited where a caller may put them in one batch() with others.
export function staffSessionRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    /** With the role as it is now: a change, or leaving the team, holds from the next request. */
    findByTokenHash: (tokenHash: string) =>
      db
        .select({
          userId: staff.userId,
          role: staff.role,
          expiresAt: staffSessions.expiresAt,
          revokedAt: staffSessions.revokedAt,
        })
        .from(staffSessions)
        .innerJoin(staff, eq(staff.id, staffSessions.staffId))
        .where(and(eq(staffSessions.tokenHash, tokenHash), isNotNull(staff.userId)))
        .get(),

    create: (session: typeof staffSessions.$inferInsert) =>
      db.insert(staffSessions).values(session),

    revokeByTokenHash: (tokenHash: string, revokedAt: string) =>
      db
        .update(staffSessions)
        .set({ revokedAt })
        .where(and(eq(staffSessions.tokenHash, tokenHash), isNull(staffSessions.revokedAt))),
  }
}
