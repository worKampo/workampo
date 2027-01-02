import { env, exports } from 'cloudflare:workers'
import { expectProblem, newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it, vi } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { countUsers, me, sessionToken, signIn } from '../access.test-support'
import { askCode, bo, enter, expectStaff, staffCookie, staffInside } from '../staff.test-support'

// Ticket #335: worKampo's team enters the backoffice with its own session, read with its role on every request.

const ROLES: StaffRole[] = ['owner', 'admin', 'support']

const staffRow = (id: string) =>
  env.DB_GLOBAL.prepare('SELECT user_id, pending_email FROM core_staff WHERE id = ?')
    .bind(id)
    .first<{ user_id: string | null; pending_email: string | null }>()

describe('entering the backoffice', () => {
  it.each(ROLES)(
    '@id:access-335-1 the %s enters with the code and is told their role',
    async (role) => {
      const { id, email } = await expectStaff(role)

      expect((await askCode(email)).status).toBe(202)
      const entered = await enter(email)

      expect(entered.status).toBe(201)
      const me = await (await bo('/me', { cookie: staffCookie(entered) })).json<{ id: string }>()
      expect(me).toMatchObject({ email, role, name: null })
      // The first time the person's account takes the place of the email they were expected with.
      expect(await staffRow(id)).toEqual({ user_id: me.id, pending_email: null })
    },
  )

  it('uses the account the person already has in the app', async () => {
    const email = newEmail()
    await signIn({ email })
    await expectStaff('support', email)

    const first = await enter(email)
    const second = await enter(email)

    expect([first.status, second.status]).toEqual([201, 201])
    expect(await countUsers(email)).toBe(1)
  })

  it('keeps the session in a strict cookie of its own, and a new one ends the one before', async () => {
    const { email } = await expectStaff('support')

    const first = await enter(email)
    const cookie = first.headers.get('Set-Cookie') ?? ''
    expect(cookie).toMatch(/^__Host-bo-session=/)
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/'])
      expect(cookie.split('; ')).toContain(attribute)

    await enter(email, { cookie: staffCookie(first) })
    expect((await bo('/me', { cookie: staffCookie(first) })).status).toBe(401)
  })

  it('a wrong code opens nothing', async () => {
    const { email } = await expectStaff('support')

    await expectProblem(await enter(email, { code: '111111' }), {
      status: 400,
      code: 'access.invalid_code',
    })
  })
})

describe('who is not in the team', () => {
  it('@id:access-335-2 is told the same with an account in the app and without one, and gets no code', async () => {
    const eva = newEmail()
    await signIn({ email: eva })
    const answers = await Promise.all([eva, newEmail()].map((email) => askCode(email)))

    for (const answer of answers) expect(answer.status).toBe(403)
    const [known, unknown] = await Promise.all(answers.map((answer) => answer.json()))
    expect(known).toMatchObject({ code: 'access.not_staff' })
    expect(known).toEqual(unknown)
  })

  it('@id:access-335-2 does not enter with a good code either, and gets no account', async () => {
    const email = newEmail()

    const answer = await enter(email)

    expect(staffCookie(answer)).toBeUndefined()
    await expectProblem(answer, { status: 403, code: 'access.not_staff' })
    expect(await countUsers(email)).toBe(0)
  })

  it('has the same limits as in the app, per email', async () => {
    const email = newEmail()
    const bindings = { RATE_LIMIT_CODE_REQUESTS_PER_EMAIL: '2' }

    const statuses = []
    for (let i = 0; i < 3; i++) statuses.push((await askCode(email, { bindings })).status)

    expect(statuses).toEqual([403, 403, 429])
  })
})

describe('the sessions of the app and of the backoffice', () => {
  it('@id:access-335-3 neither is worth anything in the other', async () => {
    const { email, cookie } = await staffInside('admin')
    const appToken = sessionToken(await signIn({ email }))
    const boToken = cookie?.split('=')[1] ?? ''
    const inApp = (header: string) =>
      exports.default.fetch('https://app.test/api/me', { headers: { Cookie: header } })

    // Each token where it is not its own, with both names of the cookie.
    for (const name of ['__Host-session', '__Host-bo-session']) {
      expect((await bo('/me', { cookie: `${name}=${appToken}` })).status).toBe(401)
      expect((await inApp(`${name}=${boToken}`)).status).toBe(401)
    }
    expect((await bo('/me', { cookie })).status).toBe(200)
    expect((await inApp(`__Host-session=${appToken}`)).status).toBe(200)
  })
})

describe('the team, read on every request', () => {
  it('@id:access-335-5 leaving the team cuts the session at the next request', async () => {
    const { id, email, cookie } = await staffInside('support')
    expect((await bo('/me', { cookie })).status).toBe(200)

    await env.DB_GLOBAL.prepare('DELETE FROM core_staff WHERE id = ?').bind(id).run()

    await expectProblem(await bo('/me', { cookie }), {
      status: 401,
      code: 'access.unauthenticated',
    })
    expect((await askCode(email)).status).toBe(403)
  })

  it('a change of role holds from the next request', async () => {
    const { id, cookie } = await staffInside('support')

    await env.DB_GLOBAL.prepare("UPDATE core_staff SET role = 'admin' WHERE id = ?").bind(id).run()

    expect(await (await bo('/me', { cookie })).json()).toMatchObject({ role: 'admin' })
  })

  it('signing out ends the session', async () => {
    const { cookie } = await staffInside('support')

    expect((await bo('/sessions/current', { method: 'DELETE', cookie })).status).toBe(204)

    expect((await bo('/me', { cookie })).status).toBe(401)
  })
})

describe('the account', () => {
  it.each(ROLES)(
    '@id:access-843-1 a name and a language the %s saves here are theirs in the app too',
    async (role) => {
      const { email, cookie } = await staffInside(role)
      const patch = (body: unknown) => bo('/me', { method: 'PATCH', body, cookie })

      const named = await (await patch({ name: ' Ana Ruiz ' })).json()
      const translated = await (await patch({ language: 'ca' })).json()

      expect(named).toMatchObject({ name: 'Ana Ruiz', role })
      expect(translated).toMatchObject({ name: 'Ana Ruiz', language: 'ca', role })
      const inApp = await me(sessionToken(await signIn({ email })))
      expect(await inApp.json()).toMatchObject({ name: 'Ana Ruiz', language: 'ca' })
    },
  )

  it('@id:access-843-1 a new name is sent to the companies they are in', async () => {
    const { email, cookie } = await staffInside('admin')
    const created = await exports.default.fetch('https://app.test/api/companies', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `__Host-session=${sessionToken(await signIn({ email }))}`,
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        name: 'Northwind Logistics',
        slug: `northwind-${crypto.randomUUID().slice(0, 8)}`,
        defaultLanguage: 'es',
        userName: 'Ana',
      }),
    })
    expect(created.status).toBe(201)
    const sendBatch = vi.fn(async () => {})

    await bo('/me', {
      method: 'PATCH',
      body: { name: 'Ana Ruiz' },
      cookie,
      bindings: { COPIES: { sendBatch } },
    })

    expect(sendBatch).toHaveBeenCalledExactlyOnceWith([
      { body: expect.objectContaining({ kind: 'person', name: 'Ana Ruiz', email }) },
    ])
  })

  it('@id:access-843-2 the role and the email are refused, also beside a good name', async () => {
    const { email, cookie } = await staffInside('support')
    const refused = [
      { role: 'owner' },
      { name: 'Ana', role: 'owner' },
      { name: 'Ana', email: newEmail() },
      { name: ' ' },
      { language: 'fr' },
      {},
    ]

    for (const body of refused)
      expect((await bo('/me', { method: 'PATCH', body, cookie })).status).toBe(400)

    const account = await (await bo('/me', { cookie })).json()
    expect(account).toMatchObject({ email, role: 'support', name: null })
  })
})
