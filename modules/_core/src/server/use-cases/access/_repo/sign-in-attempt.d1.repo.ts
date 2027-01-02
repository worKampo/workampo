import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, desc, eq, gt, inArray, lt, ne, sql } from 'drizzle-orm'
import type { AttemptStatus } from '#domain/access/sign-in/attempt/attempt'
import { users } from '#server/db/schema/global.d1'
import { signInAttempts } from '#server/db/schema/global-sign-in-attempts.d1'

type Attempt = typeof signInAttempts.$inferSelect

export function signInAttemptRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    create: (attempt: Attempt) => db.insert(signInAttempts).values(attempt),

    // One statement with or without an account, so the time it takes does not tell which emails have one.
    createForEmail: (email: string, attempt: Omit<Attempt, 'userId'>) =>
      db.insert(signInAttempts).select(
        db
          .select({
            id: sql<string>`${attempt.id}`.as('id'),
            userId: users.id,
            method: sql<Attempt['method']>`${attempt.method}`.as('method'),
            status: sql<AttemptStatus>`${attempt.status}`.as('status'),
            browser: sql<string | null>`${attempt.browser}`.as('browser'),
            os: sql<string | null>`${attempt.os}`.as('os'),
            city: sql<string | null>`${attempt.city}`.as('city'),
            createdAt: sql<string>`${attempt.createdAt}`.as('created_at'),
          })
          .from(users)
          .where(eq(users.email, email)),
      ),

    // How the last code asked for ended, if it was asked for after `askedAfter`; one already used stays as it is.
    // Nothing comes back when there is none.
    settleLastCode: (
      owner: { userId: string } | { email: string },
      { status, askedAfter }: { status: AttemptStatus; askedAfter: string },
    ) => {
      const userIds = db
        .select({ id: users.id })
        .from(users)
        .where('userId' in owner ? eq(users.id, owner.userId) : eq(users.email, owner.email))
      const last = db
        .select({ id: signInAttempts.id })
        .from(signInAttempts)
        .where(and(inArray(signInAttempts.userId, userIds), eq(signInAttempts.method, 'code')))
        .orderBy(desc(signInAttempts.createdAt), desc(signInAttempts.id))
        .limit(1)

      return db
        .update(signInAttempts)
        .set({ status })
        .where(
          and(
            inArray(signInAttempts.id, last),
            ne(signInAttempts.status, 'entered'),
            gt(signInAttempts.createdAt, askedAfter),
          ),
        )
        .returning({ id: signInAttempts.id })
        .get()
    },

    latestOf: (userId: string, limit: number) =>
      db
        .select({
          id: signInAttempts.id,
          method: signInAttempts.method,
          status: signInAttempts.status,
          browser: signInAttempts.browser,
          os: signInAttempts.os,
          city: signInAttempts.city,
          createdAt: signInAttempts.createdAt,
        })
        .from(signInAttempts)
        .where(eq(signInAttempts.userId, userId))
        .orderBy(desc(signInAttempts.createdAt), desc(signInAttempts.id))
        .limit(limit),

    deleteOlderThan: (before: string) =>
      db.delete(signInAttempts).where(lt(signInAttempts.createdAt, before)),
  }
}
