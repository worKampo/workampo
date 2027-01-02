import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, desc, eq, gt, isNull } from 'drizzle-orm'
import { sessions } from '#server/db/schema/global.d1'

// Queries are returned unawaited where a caller may put them in one batch() with other writes.
export function sessionRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    findByTokenHash: (tokenHash: string) =>
      db
        .select({
          id: sessions.id,
          userId: sessions.userId,
          expiresAt: sessions.expiresAt,
          revokedAt: sessions.revokedAt,
        })
        .from(sessions)
        .where(eq(sessions.tokenHash, tokenHash))
        .get(),

    // The newest first. Never its hash: nobody needs it to look at a session.
    activeOf: (userId: string, { now, limit }: { now: string; limit: number }) =>
      db
        .select({
          id: sessions.id,
          browser: sessions.browser,
          os: sessions.os,
          city: sessions.city,
          createdAt: sessions.createdAt,
        })
        .from(sessions)
        .where(
          and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)),
        )
        .orderBy(desc(sessions.createdAt), desc(sessions.id))
        .limit(limit),

    create: (session: typeof sessions.$inferInsert) => db.insert(sessions).values(session),

    revokeByTokenHash: (tokenHash: string, revokedAt: string) =>
      db
        .update(sessions)
        .set({ revokedAt })
        .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt))),
  }
}
