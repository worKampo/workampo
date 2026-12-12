import { env, exports } from 'cloudflare:workers'
import { postJson } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { FAKE_VALID_CODE } from '../_shared/identity/fake-identities'

// Session helpers of the HTTP integration tests.

// The Cookie header that carries a session token.
function sessionCookieHeader(token: string) {
  return `__Host-session=${token}`
}

// With the fake provider's valid code.
export function signIn({ email, previousToken }: { email: string; previousToken?: string }) {
  return postJson({
    path: '/api/sessions',
    body: { email, code: FAKE_VALID_CODE },
    cookie: previousToken ? sessionCookieHeader(previousToken) : undefined,
  })
}

export function sessionCookie(response: Response) {
  return /__Host-session=([^;]+)/.exec(response.headers.get('Set-Cookie') ?? '')?.[1]
}

export function sessionToken(response: Response) {
  const token = sessionCookie(response)
  if (!token) throw new Error('no session cookie')

  return token
}

export function me(token: string | undefined) {
  return exports.default.fetch('https://app.test/api/me', {
    headers: token ? { Cookie: sessionCookieHeader(token) } : {},
  })
}

// A domain error opens no session.
export function expectNoSession(response: Response) {
  expect(sessionCookie(response)).toBeUndefined()
}

export async function countUsers(email: string) {
  const row = await env.DB_GLOBAL.prepare('SELECT COUNT(*) AS n FROM core_users WHERE email = ?')
    .bind(email)
    .first<{ n: number }>()

  return row?.n
}
