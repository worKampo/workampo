import { env, exports } from 'cloudflare:workers'
import { newEmail, newIp } from '@workampo/server/testing/api-requests'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { signIn } from '../../access.test-support'
import { addUser } from '../../backoffice/_shared/all-users/all-users.test-support'
import { FAKE_VALID_CODE } from '../../identity/_shared/fake-identities'
import {
  askCode as askStaffCode,
  enter as enterBackoffice,
  expectStaff,
} from '../../staff.test-support'

// Ticket #849: what each sign-in of the app leaves for who gives support.

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'

afterEach(() => {
  vi.restoreAllMocks()
})

// From Chrome on Windows, in Madrid.
const post = (path: string, body: unknown) =>
  exports.default.fetch(
    new Request(`https://app.test${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': CHROME,
        'CF-Connecting-IP': newIp(),
      },
      body: JSON.stringify(body),
      cf: { city: 'Madrid' },
    }),
  )
const askCode = (email: string) => post('/api/sign-in-codes', { email })
const writeCode = (email: string, code = FAKE_VALID_CODE) => post('/api/sessions', { email, code })

async function attemptsOf(email: string) {
  const { results } = await env.DB_GLOBAL.prepare(
    'SELECT a.* FROM core_user_sign_in_attempt a JOIN core_user u ON u.id = a.user_id WHERE u.email = ? ORDER BY a.created_at, a.id',
  )
    .bind(email)
    .all()

  return results
}
const statusesOf = async (email: string) => (await attemptsOf(email)).map(({ status }) => status)

async function countAttempts() {
  const row = await env.DB_GLOBAL.prepare(
    'SELECT COUNT(*) AS n FROM core_user_sign_in_attempt',
  ).first<{ n: number }>()

  return row?.n
}

// An account that has already entered once, without that first attempt.
async function account() {
  const email = newEmail()
  await signIn({ email })
  await env.DB_GLOBAL.prepare(
    'DELETE FROM core_user_sign_in_attempt WHERE user_id = (SELECT id FROM core_user WHERE email = ?)',
  )
    .bind(email)
    .run()

  return email
}

describe('the attempts of an account', () => {
  it('@id:access-849-1 a code asked for waits, with its browser, its system and its city and never the IP', async () => {
    const { id, email } = await addUser({})

    const response = await askCode(email)

    expect(response.status).toBe(202)
    // Every column there is: none holds the IP.
    expect(await attemptsOf(email)).toEqual([
      {
        id: expect.any(String),
        user_id: id,
        method: 'code',
        status: 'pending',
        browser: 'Chrome',
        os: 'Windows',
        city: 'Madrid',
        created_at: expect.any(String),
      },
    ])
  })

  it('@id:access-849-2 a wrong code fails it, and the right one afterwards enters', async () => {
    const email = await account()
    await askCode(email)

    await writeCode(email, '111111')
    const failed = await statusesOf(email)
    await writeCode(email)

    expect(failed).toEqual(['failed'])
    expect(await statusesOf(email)).toEqual(['entered'])
  })

  it('@id:access-849-2 of two codes only the last one is settled, and a used one stays so', async () => {
    const email = await account()
    await askCode(email)
    await askCode(email)

    await writeCode(email)
    await writeCode(email, '111111')

    expect(await statusesOf(email)).toEqual(['pending', 'entered'])
  })

  it('@id:access-849-1 a code written when its time has passed leaves the attempt as expired', async () => {
    const email = await account()
    await askCode(email)
    await env.DB_GLOBAL.prepare(
      "UPDATE core_user_sign_in_attempt SET created_at = '2026-12-09T10:00:00.000Z' WHERE user_id = (SELECT id FROM core_user WHERE email = ?)",
    )
      .bind(email)
      .run()

    await writeCode(email, '111111')

    expect(await statusesOf(email)).toEqual(['pending'])
  })

  it('@id:access-849-3 an email with no account leaves no trace, and its first entry does', async () => {
    const email = newEmail()
    const before = await countAttempts()

    await askCode(email)
    await writeCode(email, '111111')
    const after = await countAttempts()
    await writeCode(email)

    expect(after).toBe(before)
    expect(await attemptsOf(email)).toMatchObject([{ status: 'entered', browser: 'Chrome' }])
  })

  it('the session keeps from where it was opened too', async () => {
    const email = newEmail()

    await writeCode(email)

    const session = await env.DB_GLOBAL.prepare(
      'SELECT browser, os, city FROM core_user_session WHERE user_id = (SELECT id FROM core_user WHERE email = ?)',
    )
      .bind(email)
      .first()
    expect(session).toEqual({ browser: 'Chrome', os: 'Windows', city: 'Madrid' })
  })

  it('entering with Google is an attempt of its own', async () => {
    const before = (await attemptsOf('google@example.com')).length
    const start = await exports.default.fetch('https://app.test/api/sessions/google', {
      redirect: 'manual',
    })
    const cookie = /__Host-oauth_state=([^;]+)/.exec(start.headers.get('Set-Cookie') ?? '')?.[1]

    await exports.default.fetch(
      `https://app.test/api/sessions/google/callback?code=fake-google&state=${cookie}`,
      { redirect: 'manual', headers: { Cookie: `__Host-oauth_state=${cookie}` } },
    )

    const attempts = await attemptsOf('google@example.com')
    expect(attempts).toHaveLength(before + 1)
    expect(attempts.at(-1)).toMatchObject({ method: 'google', status: 'entered', browser: null })
  })

  it('entering the backoffice leaves none: it is not the app', async () => {
    const { email } = await expectStaff('support')
    await askStaffCode(email)

    await enterBackoffice(email)

    expect(await attemptsOf(email)).toEqual([])
  })

  it('an attempt that cannot be saved does not stop anybody from entering', async () => {
    const reported = vi.spyOn(console, 'error').mockImplementation(() => {})
    const email = await account()
    await env.DB_GLOBAL.prepare(
      'ALTER TABLE core_user_sign_in_attempt RENAME TO attempts_away',
    ).run()

    const asked = await askCode(email)
    const entered = await writeCode(email)
    await env.DB_GLOBAL.prepare(
      'ALTER TABLE attempts_away RENAME TO core_user_sign_in_attempt',
    ).run()

    expect([asked.status, entered.status]).toEqual([202, 201])
    expect(reported.mock.calls.join()).toContain('access.sign_in_attempt_not_saved')
    expect(reported.mock.calls.join()).not.toContain(email)
  })

  it('goes with its account when it is deleted', async () => {
    const { id, email } = await addUser({})
    await askCode(email)
    const before = await countAttempts()

    await env.DB_GLOBAL.prepare('DELETE FROM core_user WHERE id = ?').bind(id).run()

    expect(await countAttempts()).toBe((before ?? 0) - 1)
  })
})
