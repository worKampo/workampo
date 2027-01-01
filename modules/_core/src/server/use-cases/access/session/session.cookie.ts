import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { SESSION_TTL_DAYS } from '#domain/access/session/session'

// `host` prefix: __Host-<name>, Secure, Path=/ and no Domain, so no subdomain can read or set it.
const PREFIX = 'host'

const cookieOf = ({ name, sameSite }: { name: string; sameSite: 'Lax' | 'Strict' }) => {
  const options = { prefix: PREFIX, httpOnly: true, secure: true, sameSite, path: '/' } as const

  return {
    set: (c: Context, token: string) =>
      setCookie(c, name, token, { ...options, maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 }),
    read: (c: Context): string | undefined => getCookie(c, name, PREFIX),
    clear: (c: Context) => {
      deleteCookie(c, name, options)
    },
  }
}

const app = cookieOf({ name: 'session', sameSite: 'Lax' })

export const setSessionCookie = app.set
export const readSessionCookie = app.read
export const clearSessionCookie = app.clear

// The backoffice's. Another name, because in local both share the host and a cookie knows no ports; and
// Strict, because nobody arrives there from another site.
export const staffSessionCookie = cookieOf({ name: 'bo-session', sameSite: 'Strict' })
