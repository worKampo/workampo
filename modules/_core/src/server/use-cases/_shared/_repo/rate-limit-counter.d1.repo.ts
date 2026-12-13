import { globalDb } from '@workampo/server/db/d1-global-db'
import { lt, sql } from 'drizzle-orm'
import { rateLimitCounters } from '#server/db/schema/global.d1'

export function rateLimitCounterRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    // One atomic upsert: concurrent hits never lose a count.
    async increment(counter: { key: string; windowStartedAt: string; expiresAt: string }) {
      const [row] = await db
        .insert(rateLimitCounters)
        .values({ ...counter, count: 1 })
        .onConflictDoUpdate({
          target: [rateLimitCounters.key, rateLimitCounters.windowStartedAt],
          set: { count: sql`${rateLimitCounters.count} + 1` },
        })
        .returning({ count: rateLimitCounters.count })

      if (!row) throw new Error('the counter upsert returned no row')

      return row.count
    },

    deleteExpired: (now: string) =>
      db.delete(rateLimitCounters).where(lt(rateLimitCounters.expiresAt, now)),
  }
}
