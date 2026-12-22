import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../../../env'
import { windowEnd, windowStart } from '../window/window'

// Runs after the route, so the 429 of any domain tells the client when its window ends.
export const retryAfter = createMiddleware<AppEnv>(async (c, next) => {
  await next()

  if (c.res.status !== 429) return
  const seconds = c.var.env.RATE_LIMIT_WINDOW_SECONDS
  const now = new Date()
  const end = windowEnd(windowStart(now, seconds), seconds)
  c.header('Retry-After', String(Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 1000))))
})
