import { globalDb } from '@workampo/server/db/d1-global-db'
import { asc, gt, inArray, lt } from 'drizzle-orm'
import { deadLetters } from '#server/db/schema/global.d1'

type DeadLetter = typeof deadLetters.$inferInsert

// The messages a queue gave up on, kept in DB_GLOBAL because Queues Free keeps a message one day
// (ADR-0096). A body may hold personal data: it is deleted once applied or after 7 days.
export function deadLetterRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    // Keyed by the message id, so a message delivered twice is stored once.
    store: async (letters: readonly DeadLetter[]) => {
      const [first, ...rest] = letters.map((letter) =>
        db.insert(deadLetters).values(letter).onConflictDoNothing(),
      )
      if (first) await db.batch([first, ...rest])
    },

    page: ({ after, limit }: { after: string; limit: number }) =>
      db
        .select({ id: deadLetters.id, body: deadLetters.body })
        .from(deadLetters)
        .where(gt(deadLetters.id, after))
        .orderBy(asc(deadLetters.id))
        .limit(limit)
        .all(),

    // Deletes the letters applied, then every letter stored before `before`; answers how many of
    // those old ones it deleted.
    discard: async ({ applied, before }: { applied: readonly string[]; before: string }) => {
      const old = db
        .delete(deadLetters)
        .where(lt(deadLetters.createdAt, before))
        .returning({ id: deadLetters.id })
      if (!applied.length) return (await old).length

      const [, dropped] = await db.batch([
        db.delete(deadLetters).where(inArray(deadLetters.id, [...applied])),
        old,
      ])

      return dropped.length
    },
  }
}
