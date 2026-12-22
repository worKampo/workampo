import { rateLimitCounterRepo } from '../../_repo/rate-limit-counter.d1.repo'

// A counter whose window has ended can never block again; the daily cron removes it.
export async function deleteExpiredCounters(env: { DB_GLOBAL: D1Database }, now: Date) {
  await rateLimitCounterRepo(env).deleteExpired(now.toISOString())
}
