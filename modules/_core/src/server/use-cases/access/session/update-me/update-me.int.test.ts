import { env, exports } from 'cloudflare:workers'
import { expectProblem as expectProblemOf, newEmail } from '@workampo/server/testing/api-requests'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectNoSession, me, sessionToken, signIn } from '../../access.test-support'

const ORIGIN = 'https://app.test'

// A domain error: its problem and no session opened.
async function expectProblem(response: Response, expected: { status: number; code: string }) {
  await expectProblemOf(response, expected)
  expectNoSession(response)
}

afterEach(() => {
  vi.restoreAllMocks()
})

async function newSession() {
  const token = sessionToken(await signIn({ email: newEmail() }))
  const { id } = await (await me(token)).json<{ id: string }>()

  return { token, userId: id }
}

// Same-origin and without X-Client-Version, which the API logs by design.
function patchMe({
  token,
  body,
  headers = { 'Content-Type': 'application/json' },
}: {
  token?: string | undefined
  body: string
  headers?: Record<string, string>
}) {
  return exports.default.fetch(`${ORIGIN}/api/me`, {
    method: 'PATCH',
    headers: {
      Origin: ORIGIN,
      ...headers,
      ...(token && { Cookie: `__Host-session=${token}` }),
    },
    body,
  })
}

const patchJson = (token: string | undefined, body: unknown) =>
  patchMe({ token, body: JSON.stringify(body) })

async function languageOf(userId: string) {
  const row = await env.DB_GLOBAL.prepare('SELECT language FROM core_users WHERE id = ?')
    .bind(userId)
    .first<{ language: string | null }>()

  return row?.language
}

const corsHeaders = (response: Response) =>
  [...response.headers.keys()].filter((name) => name.startsWith('access-control-allow-'))

describe('PATCH /api/me', () => {
  it('@id:access-94-3 saves a language of the list and GET /api/me gives it back', async () => {
    const { token, userId } = await newSession()

    const response = await patchJson(token, { language: 'es' })

    expect(response.status).toBe(200)
    // The whole shape, altKey included since ticket #455, is in R12 and me.int.test.ts.
    expect(await response.json()).toMatchObject({
      id: userId,
      email: expect.any(String),
      name: null,
      language: 'es',
    })
    expect(await (await me(token)).json()).toMatchObject({ language: 'es' })
    expect(await languageOf(userId)).toBe('es')
  })

  // Ticket #455 adds altKey (@id:access-455-1).
  it('R12 GET and PATCH answer exactly id, email, name, language and altKey', async () => {
    const { token } = await newSession()

    const read = await (await me(token)).json<object>()
    const written = await (await patchJson(token, { language: 'ca' })).json<object>()

    expect(Object.keys(read).sort()).toEqual(['altKey', 'email', 'id', 'language', 'name'])
    expect(Object.keys(written).sort()).toEqual(['altKey', 'email', 'id', 'language', 'name'])
  })

  it('R12 logs nothing', async () => {
    const logs = (['log', 'info', 'warn', 'error'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    )
    const { token } = await newSession()
    for (const log of logs) log.mockClear()

    const response = await patchJson(token, { language: 'en' })

    expect(response.status).toBe(200)
    expect(logs.flatMap((log) => log.mock.calls)).toEqual([])
  })

  for (const language of ['fr', 'ES', 'es-ES', '../en', '', 123, null])
    it(`R1 the language ${JSON.stringify(language)} answers 400 and changes nothing`, async () => {
      const { token, userId } = await newSession()

      await expectProblem(await patchJson(token, { language }), {
        status: 400,
        code: 'access.invalid_request',
      })
      expect(await languageOf(userId)).toBeNull()
    })

  it('R1 an empty body or a field of more answers 400 and changes nothing', async () => {
    const { token, userId } = await newSession()

    for (const body of [{}, { language: 'es', theme: 'dark' }])
      await expectProblem(await patchJson(token, body), {
        status: 400,
        code: 'access.invalid_request',
      })
    expect(await languageOf(userId)).toBeNull()
  })

  it('@id:companies-412-17 saves the name trimmed and leaves the language as it was', async () => {
    const { token } = await newSession()
    await patchJson(token, { language: 'ca' })

    const response = await patchJson(token, { name: '  Ana Ruiz ' })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ name: 'Ana Ruiz', language: 'ca' })
    expect(await (await me(token)).json()).toMatchObject({ name: 'Ana Ruiz', language: 'ca' })
  })

  it('@id:companies-412-17 a name that is empty, too long or hides text answers 400 and changes nothing', async () => {
    const { token } = await newSession()

    for (const name of ['', '   ', 'a'.repeat(81), 'A\u202Ena', null])
      await expectProblem(await patchJson(token, { name }), {
        status: 400,
        code: 'access.invalid_request',
      })
    expect(await (await me(token)).json()).toMatchObject({ name: null })
  })

  it('R2 changes only the account of the session, and a userId in the body is refused', async () => {
    const ana = await newSession()
    const bea = await newSession()

    expect((await patchJson(ana.token, { language: 'es' })).status).toBe(200)
    await expectProblem(await patchJson(ana.token, { language: 'ca', userId: bea.userId }), {
      status: 400,
      code: 'access.invalid_request',
    })

    expect(await languageOf(ana.userId)).toBe('es')
    expect(await languageOf(bea.userId)).toBeNull()
  })

  it('R3 without a session, with a made-up one or a signed-out one answers 401 and changes nothing', async () => {
    const { token, userId } = await newSession()
    const signedOut = await exports.default.fetch(`${ORIGIN}/api/sessions/current`, {
      method: 'DELETE',
      headers: { Cookie: `__Host-session=${token}` },
    })
    expect(signedOut.status).toBe(204)

    for (const session of [undefined, crypto.randomUUID(), token])
      await expectProblem(await patchJson(session, { language: 'es' }), {
        status: 401,
        code: 'access.unauthenticated',
      })
    expect(await languageOf(userId)).toBeNull()
  })

  it('R4 a body that is not JSON answers 400 and changes nothing', async () => {
    const { token, userId } = await newSession()

    for (const [contentType, body] of [
      ['text/plain', JSON.stringify({ language: 'es' })],
      ['application/x-www-form-urlencoded', 'language=es'],
    ] as const)
      await expectProblem(
        await patchMe({ token, body, headers: { 'Content-Type': contentType } }),
        {
          status: 400,
          code: 'access.invalid_request',
        },
      )
    expect(await languageOf(userId)).toBeNull()
  })

  it('R4 malformed JSON answers 400 api.malformed_json and changes nothing', async () => {
    const { token, userId } = await newSession()

    await expectProblem(await patchMe({ token, body: '{"language":' }), {
      status: 400,
      code: 'api.malformed_json',
    })
    expect(await languageOf(userId)).toBeNull()
  })

  // PATCH with JSON needs a preflight, and the API grants none. Passes today: it guards that.
  it('R4 neither a foreign preflight nor a foreign PATCH gets a CORS grant', async () => {
    const { token } = await newSession()
    const foreign = { Origin: 'https://evil.test' }

    const preflight = await exports.default.fetch(`${ORIGIN}/api/me`, {
      method: 'OPTIONS',
      headers: {
        ...foreign,
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'content-type',
      },
    })
    expect(corsHeaders(preflight)).toEqual([])

    const patch = await patchMe({
      token,
      body: JSON.stringify({ language: 'es' }),
      headers: { ...foreign, 'Content-Type': 'application/json' },
    })

    expect(corsHeaders(patch)).toEqual([])
  })
})
