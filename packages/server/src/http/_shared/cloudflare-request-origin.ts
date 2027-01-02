import type { Context } from 'hono'
import type { RequestOrigin } from './request-origin'

// Cloudflare always sets CF-Connecting-IP; only local tools may lack it. The city is approximate, and not always known.
export function requestOrigin(c: Context): RequestOrigin {
  const city = c.req.raw.cf?.city

  return {
    ipAddress: c.req.header('CF-Connecting-IP') ?? 'unknown',
    userAgent: c.req.header('User-Agent'),
    ...(typeof city === 'string' && { city }),
  }
}
