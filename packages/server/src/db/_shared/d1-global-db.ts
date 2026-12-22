import { drizzle } from 'drizzle-orm/d1'
import type { GlobalDbEnv } from './global-db-env'

// The only reader of the DB_GLOBAL binding: repos receive this client.
export function globalDb(env: GlobalDbEnv) {
  return drizzle(env.DB_GLOBAL, { casing: 'snake_case' })
}
