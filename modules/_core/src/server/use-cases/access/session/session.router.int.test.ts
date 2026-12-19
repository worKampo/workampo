import { env, exports } from 'cloudflare:workers'
import { sha256Hex } from '@workampo/server/crypto/sha256-hex'
import { newEmail } from '@workampo/server/testing/api-requests'
import { expect, it } from 'vitest'
import { me, sessionToken, signIn } from '../access.test-support'

const DAY_MS = 24 * 60 * 60 * 1000

it('@id:access-96-13 the session cookie is __Host-, HttpOnly, Secure, SameSite=Lax, Path=/ and has no Domain', async () => {
  const response = await signIn({ email: newEmail() })

  const cookie = (response.headers.get('Set-Cookie') ?? '')
    .split(/,(?=\s*__Host-)/)
    .find((c) => c.trim().startsWith('__Host-session='))
  expect(cookie).toBeDefined()
  for (const attribute of [/;\s*HttpOnly/i, /;\s*Secure/i, /;\s*SameSite=Lax/i, /;\s*Path=\//i]) {
    expect(cookie).toMatch(attribute)
  }
  expect(cookie).not.toMatch(/Domain=/i)
})

it('@id:access-96-13 signing in again replaces the session the browser had', async () => {
  const email = newEmail()
  const previous = sessionToken(await signIn({ email }))

  const current = sessionToken(await signIn({ email, previousToken: previous }))

  expect(current).not.toBe(previous)
  await expectUnauthenticated(previous)
  expect((await me(current)).status).toBe(200)
})

it('@id:access-96-14 signing out revokes the session and deletes the cookie', async () => {
  const token = sessionToken(await signIn({ email: newEmail() }))

  const response = await exports.default.fetch('https://app.test/api/sessions/current', {
    method: 'DELETE',
    headers: { Cookie: `__Host-session=${token}` },
  })

  expect(response.status).toBe(204)
  expect(response.headers.get('Set-Cookie')).toMatch(/__Host-session=.*Max-Age=0/i)
  await expectUnauthenticated(token)
})

it('@id:access-96-15 the expired session of the seed answers 401', async () => {
  await insertSession({
    token: 'seed-expired-session',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  })

  await expectUnauthenticated('seed-expired-session')
})

it('@id:access-96-15 a session created 30 days and 1 second ago answers 401', async () => {
  const token = crypto.randomUUID()
  await insertSession({ token, createdAt: new Date(Date.now() - 30 * DAY_MS - 1000) })

  await expectUnauthenticated(token)
})

it('@id:access-96-15 a session created 29 days ago is still valid', async () => {
  const token = crypto.randomUUID()
  await insertSession({ token, createdAt: new Date(Date.now() - 29 * DAY_MS) })

  const response = await me(token)

  expect(response.status).toBe(200)
})

it('@id:companies-90-8 /api/me says an account without a name has none', async () => {
  const token = sessionToken(await signIn({ email: newEmail() }))

  const response = await me(token)

  // The whole shape, altKey included since ticket #455, is in me/me.int.test.ts.
  expect(await response.json()).toMatchObject({
    id: expect.any(String),
    email: expect.any(String),
    name: null,
    language: null,
  })
})

it('@id:companies-90-9 /api/me gives the name of an account that has one', async () => {
  const token = sessionToken(await signIn({ email: newEmail() }))
  const { id } = await (await me(token)).json<{ id: string }>()
  await env.DB_GLOBAL.prepare("UPDATE core_users SET name = 'Ana Núñez' WHERE id = ?")
    .bind(id)
    .run()

  const response = await me(token)

  expect(await response.json()).toMatchObject({ id, name: 'Ana Núñez' })
})

async function expectUnauthenticated(token: string) {
  const response = await me(token)

  expect(response.status).toBe(401)
  expect(await response.json()).toMatchObject({ code: 'access.unauthenticated' })
}

// A user with a session created at `createdAt` that lasts 30 days.
async function insertSession({ token, createdAt }: { token: string; createdAt: Date }) {
  const userId = crypto.randomUUID()
  const at = createdAt.toISOString()
  const expiresAt = new Date(createdAt.getTime() + 30 * DAY_MS).toISOString()

  await env.DB_GLOBAL.batch([
    env.DB_GLOBAL.prepare(
      'INSERT INTO core_users (id, email, created_at, updated_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, `new-${userId}@example.com`, at, at),
    env.DB_GLOBAL.prepare(
      'INSERT INTO core_sessions (id, user_id, token_hash, created_at, expires_at, revoked_at) VALUES (?, ?, ?, ?, ?, NULL)',
    ).bind(crypto.randomUUID(), userId, await sha256Hex(token), at, expiresAt),
  ])
}
