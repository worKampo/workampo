import { exports } from 'cloudflare:workers'
import { FAKE_VALID_CODE } from '@workampo/core/server/use-cases/_shared/identity/fake-identities'

// The Worker test's own requests: the core keeps its test helpers unexported (the person, 2026-12-02).

export function newEmail() {
  return `new-${crypto.randomUUID()}@example.com`
}

export function newIp() {
  return `2001:db8::${crypto.randomUUID().slice(0, 4)}`
}

// With the fake provider's valid code.
export function signIn({ email }: { email: string }) {
  return exports.default.fetch('https://app.test/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': newIp() },
    body: JSON.stringify({ email, code: FAKE_VALID_CODE }),
  })
}

export function sessionToken(response: Response) {
  const token = /__Host-session=([^;]+)/.exec(response.headers.get('Set-Cookie') ?? '')?.[1]
  if (!token) throw new Error('no session cookie')

  return token
}

export function me(token: string | undefined) {
  return exports.default.fetch('https://app.test/api/me', {
    headers: token ? { Cookie: `__Host-session=${token}` } : {},
  })
}
