import { env, exports } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { me, sessionToken, signIn } from '../../access.test-support'

// Ticket #455: every account has its code (`altKey`, «Código» on screen), given when the account is
// created, stored normalized in `core_users.alt_key` and answered by GET and PATCH /api/me.

const ORIGIN = 'https://app.test'
const ALT_KEY = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/

type Me = {
  id: string
  email: string
  name: string | null
  language: string | null
  altKey: unknown
}

async function newAccount(email = newEmail()) {
  const token = sessionToken(await signIn({ email }))
  const body = await (await me(token)).json<Me>()

  return { ...body, email, token }
}

async function storedAltKey(userId: string) {
  const row = await env.DB_GLOBAL.prepare('SELECT alt_key FROM core_users WHERE id = ?')
    .bind(userId)
    .first<{ alt_key: string | null }>()

  return row?.alt_key
}

const patchLanguage = (token: string, language: string) =>
  exports.default.fetch(`${ORIGIN}/api/me`, {
    method: 'PATCH',
    headers: {
      Origin: ORIGIN,
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
    },
    body: JSON.stringify({ language }),
  })

describe('GET /api/me, the code of the account', () => {
  it.fails('@id:access-455-1 a new account has a code of three consonants, a hyphen and four digits, stored as given', async () => {
    const account = await newAccount()

    expect(account.altKey).toMatch(ALT_KEY)
    expect(await storedAltKey(account.id)).toBe(account.altKey)
  })

  it.fails('@id:access-455-1 GET and PATCH answer exactly id, email, name, language and altKey', async () => {
    const account = await newAccount()

    const read = await (await me(account.token)).json<Me>()
    const written = await (await patchLanguage(account.token, 'es')).json<Me>()

    expect(Object.keys(read).sort()).toEqual(['altKey', 'email', 'id', 'language', 'name'])
    expect(Object.keys(written).sort()).toEqual(['altKey', 'email', 'id', 'language', 'name'])
    expect(written.altKey).toBe(read.altKey)
  })

  it.fails('@id:access-455-1 two accounts get two different codes', async () => {
    const [ana, bea] = await Promise.all([newAccount(), newAccount()])

    expect(ana.altKey).toMatch(ALT_KEY)
    expect(bea.altKey).toMatch(ALT_KEY)
    expect(ana.altKey).not.toBe(bea.altKey)
  })

  it.fails('@id:access-455-2 signing in again keeps the code', async () => {
    const account = await newAccount()

    const again = sessionToken(await signIn({ email: account.email }))

    expect((await (await me(again)).json<Me>()).altKey).toBe(account.altKey)
    expect(await storedAltKey(account.id)).toBe(account.altKey)
  })

  it.fails('@id:access-455-2 changing the language keeps the code', async () => {
    const account = await newAccount()

    for (const language of ['es', 'ca', 'en']) {
      const response = await patchLanguage(account.token, language)
      expect(response.status).toBe(200)
      expect((await response.json<Me>()).altKey).toBe(account.altKey)
    }
    expect((await (await me(account.token)).json<Me>()).altKey).toBe(account.altKey)
    expect(await storedAltKey(account.id)).toBe(account.altKey)
  })

  it.fails('@id:access-455-2 two first sign-ins of one email at once leave one account with one code', async () => {
    const email = newEmail()

    const tokens = await Promise.all([signIn({ email }), signIn({ email })])

    const codes = await Promise.all(
      tokens.map(async (response) => (await (await me(sessionToken(response))).json<Me>()).altKey),
    )
    expect(codes[0]).toMatch(ALT_KEY)
    expect(codes[1]).toBe(codes[0])
  })

  it.fails('@id:access-455-1 an account created before its code was given answers altKey null, not another code', async () => {
    const account = await newAccount()
    await env.DB_GLOBAL.prepare('UPDATE core_users SET alt_key = NULL WHERE id = ?')
      .bind(account.id)
      .run()

    const read = await (await me(account.token)).json<Me>()

    // Until the backfill runs (E6): /api/me reads the code, it never makes one up.
    expect(read).toMatchObject({ id: account.id, altKey: null })
    expect(await storedAltKey(account.id)).toBeNull()
  })
})
