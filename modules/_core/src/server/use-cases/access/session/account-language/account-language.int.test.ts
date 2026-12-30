import { env } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { Hono } from 'hono'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AppEnv } from '../../../env'
import { me, sessionToken, signIn } from '../../access.test-support'
import { accountLanguage } from './account-language'

const app = new Hono<AppEnv>().get('/', async (c) =>
  c.json({ language: (await accountLanguage(c)) ?? null }),
)

afterEach(() => vi.restoreAllMocks())

describe('the language of the account behind a public page', () => {
  it('@id:public-site-438-1 is the one of the account that is signed in', async () => {
    const token = await signedIn('ca')

    expect(await languageOf(token)).toBe('ca')
  })

  it('@id:public-site-438-1 is of each session’s own account, never another’s', async () => {
    const [catalan, spanish] = [await signedIn('ca'), await signedIn('es')]

    expect(await languageOf(spanish)).toBe('es')
    expect(await languageOf(catalan)).toBe('ca')
  })

  it('is absent while the account has chosen none', async () => {
    expect(await languageOf(await signedIn())).toBeNull()
  })

  it('@id:public-site-438-1 is absent with no session, an unknown one, a revoked one and an expired one', async () => {
    const revoked = await signedIn('ca')
    const expired = await signedIn('ca')
    await changeSessions(revoked, "revoked_at = '2026-01-01T00:00:00.000Z'")
    await changeSessions(expired, "expires_at = '2026-01-01T00:00:00.000Z'")

    expect(await languageOf()).toBeNull()
    expect(await languageOf('unknown')).toBeNull()
    expect(await languageOf(revoked)).toBeNull()
    expect(await languageOf(expired)).toBeNull()
  })

  it('without a session cookie the database is not asked', async () => {
    const prepare = vi.fn()

    expect(await languageOf(undefined, { prepare })).toBeNull()
    expect(prepare).not.toHaveBeenCalled()
  })

  it('@id:public-site-438-1 is absent when the database fails, and the log keeps no detail', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const token = await signedIn('ca')
    const prepare = () => {
      throw new Error('secret a@b.test')
    }

    expect(await languageOf(token, { prepare })).toBeNull()
    const logged = log.mock.calls.flat().join('\n')
    expect(logged).toContain('account_language.read_failed')
    expect(logged).not.toContain('secret')
    expect(logged).not.toContain(token)
  })
})

async function languageOf(token?: string, database: object = env.DB_GLOBAL) {
  const response = await app.request(
    'https://app.test/',
    { headers: token ? { Cookie: `__Host-session=${token}` } : {} },
    { ...env, DB_GLOBAL: database },
  )
  expect(response.status).toBe(200)

  return (await response.json<{ language: string | null }>()).language
}

async function signedIn(language?: string) {
  const token = sessionToken(await signIn({ email: newEmail() }))
  const { id } = await (await me(token)).json<{ id: string }>()
  await env.DB_GLOBAL.prepare('UPDATE core_user SET language = ? WHERE id = ?')
    .bind(language ?? null, id)
    .run()

  return token
}

async function changeSessions(token: string, change: string) {
  const { id } = await (await me(token)).json<{ id: string }>()
  await env.DB_GLOBAL.prepare(`UPDATE core_user_session SET ${change} WHERE user_id = ?`)
    .bind(id)
    .run()
}
