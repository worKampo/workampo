import { env } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { me, sessionToken, signIn } from '../../access.test-support'

// Ticket #455, E10: the name belongs to the person; signing in only ever fills it when empty, and the
// provider gives none today. These pass already: they guard that a sign-in never overwrites it
// (ADR-0095 point 5). The Google case is in google-callback.int.test.ts.

async function setName(userId: string, name: string | null) {
  await env.DB_GLOBAL.prepare('UPDATE core_users SET name = ? WHERE id = ?')
    .bind(name, userId)
    .run()
}

describe('signing in again, the name of the account', () => {
  it('@id:access-455-5 signing in again with an email code keeps the name I wrote', async () => {
    const email = newEmail()
    const { id } = await (await me(sessionToken(await signIn({ email })))).json<{ id: string }>()
    await setName(id, 'Ana')

    const again = await me(sessionToken(await signIn({ email })))

    expect(await again.json()).toMatchObject({ id, name: 'Ana' })
  })

  it('@id:access-455-5 a unicode name with spaces is kept exactly', async () => {
    const email = newEmail()
    const { id } = await (await me(sessionToken(await signIn({ email })))).json<{ id: string }>()
    const name = 'Ana María Núñez-Ölçer 日本'
    await setName(id, name)

    await signIn({ email })
    await signIn({ email })

    const read = await env.DB_GLOBAL.prepare('SELECT name FROM core_users WHERE id = ?')
      .bind(id)
      .first<{ name: string | null }>()
    expect(read?.name).toBe(name)
  })

  it('@id:access-455-5 an account without a name still has none after signing in again', async () => {
    const email = newEmail()
    const { id } = await (await me(sessionToken(await signIn({ email })))).json<{ id: string }>()

    const again = await me(sessionToken(await signIn({ email })))

    expect(await again.json()).toMatchObject({ id, name: null })
  })
})
