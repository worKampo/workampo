import { env } from 'cloudflare:workers'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'

// DB_GLOBAL with someone else writing in between: `write` runs once, just before the first batch sent when
// `isTime` says so. A plain object, not a proxy: Sentry replaces the methods of the binding it is given.
export function racingGlobalDb({
  isTime,
  write,
}: {
  isTime: () => boolean
  write: () => Promise<unknown>
}): GlobalDbEnv['DB_GLOBAL'] {
  const db = env.DB_GLOBAL
  let pending = true

  return {
    prepare: (query) => db.prepare(query),
    batch: async <T>(statements: D1PreparedStatement[]) => {
      if (pending && isTime()) {
        pending = false
        await write()
      }

      return db.batch<T>(statements)
    },
    exec: (query) => db.exec(query),
    withSession: (constraint) => db.withSession(constraint),
    dump: () => db.dump(),
  }
}
