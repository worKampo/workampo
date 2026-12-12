import { env, exports } from 'cloudflare:workers'
import { ACCESS_ERROR_CODES } from '@workampo/core/domain/access/errors'
import { ERROR_CODES } from '@workampo/core/domain/errors'
import { AccessError } from '@workampo/core/server/use-cases/access/errors'
import { CompaniesError } from '@workampo/core/server/use-cases/companies/errors'
import { ERROR_REFERENCE } from '@workampo/protocol/api-errors'
import { newEmail, newIp } from '@workampo/server/testing/api-requests'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { me } from '../test/api-requests'
import { app } from './index'
import {
  createCompany,
  failWith,
  newSession,
  ORIGIN,
  parseLine,
  sentryEvents,
  spySentry,
} from './index.test-support'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

// i#171, ADR-0078 sections 3, 6, 8 and 10.
function startCode(
  init: { body?: string; email?: string; ip?: string } = {},
  bindings?: typeof env,
) {
  const request = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': init.ip ?? newIp() },
    body: init.body ?? JSON.stringify({ email: init.email ?? newEmail() }),
  }

  return bindings
    ? app.request('https://app.test/api/sign-in-codes', request, bindings)
    : exports.default.fetch('https://app.test/api/sign-in-codes', request)
}

async function expectProblem(
  response: Response,
  { status, code, title }: { status: number; code: string; title: string },
) {
  expect(response.status).toBe(status)
  expect(response.headers.get('Content-Type')).toContain('application/problem+json')
  expect(await response.json()).toMatchObject({ status, code, title })
}

it('a malformed JSON body answers 400 problem+json with api.malformed_json', async () => {
  await expectProblem(await startCode({ body: '{"email":' }), {
    status: 400,
    code: 'api.malformed_json',
    title: 'Bad Request',
  })
})

it('an unknown /api path answers 404 problem+json with api.not_found for any method', async () => {
  for (const method of ['GET', 'POST']) {
    // Same-origin, as the clients send it: csrf() refuses a POST without Origin before routing.
    const response = await exports.default.fetch('https://app.test/api/nothing-here', {
      method,
      headers: { Origin: 'https://app.test' },
    })

    await expectProblem(response, { status: 404, code: 'api.not_found', title: 'Not Found' })
  }
})

it('every problem+json carries the HTTP reason phrase as title', async () => {
  // A fixed instant mid-window, so both requests fall in the same rate-limit window.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'))
  const unauthorized = await me(undefined)
  expect(unauthorized.status).toBe(401)
  expect(await unauthorized.json()).toMatchObject({ title: 'Unauthorized' })

  const bindings = Object.assign({}, env, { RATE_LIMIT_CODE_REQUESTS_PER_EMAIL: '1' })
  const email = newEmail()
  expect((await startCode({ email }, bindings)).status).toBe(202)
  expect(await (await startCode({ email }, bindings)).json()).toMatchObject({
    title: 'Too Many Requests',
  })
})

it('a 429 carries Retry-After in whole seconds within the rate-limit window', async () => {
  // A fixed instant mid-window, so both requests fall in the same rate-limit window.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'))
  const bindings = Object.assign({}, env, { RATE_LIMIT_CODE_REQUESTS_PER_EMAIL: '1' })
  const email = newEmail()
  expect((await startCode({ email }, bindings)).status).toBe(202)

  const response = await startCode({ email }, bindings)

  expect(response.status).toBe(429)
  const retryAfter = response.headers.get('Retry-After') ?? ''
  expect(retryAfter).toMatch(/^\d+$/)
  expect(Number(retryAfter)).toBeGreaterThanOrEqual(1)
  expect(Number(retryAfter)).toBeLessThanOrEqual(Number(env.RATE_LIMIT_WINDOW_SECONDS))
})

it('/api responses, success and error, carry no-store and nosniff', async () => {
  const responses = [await startCode(), await me(undefined)]

  expect(responses.map((response) => response.status)).toEqual([202, 401])
  for (const response of responses) {
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
  }
})

it('a JSON body over 100 KB answers 413 problem+json with api.body_too_large', async () => {
  const body = JSON.stringify({ email: 'a'.repeat(100 * 1024) })

  await expectProblem(await startCode({ body }), {
    status: 413,
    code: 'api.body_too_large',
    title: 'Payload Too Large',
  })
})

it('/api without a trailing slash answers 404 problem+json too', async () => {
  const response = await exports.default.fetch('https://app.test/api')

  await expectProblem(response, { status: 404, code: 'api.not_found', title: 'Not Found' })
})

it('the answer of csrf() also carries no-store and nosniff', async () => {
  const response = await exports.default.fetch('https://app.test/api/sign-in-codes', {
    method: 'POST',
    headers: { Origin: 'https://evil.test', 'Content-Type': 'text/plain' },
    body: '{}',
  })

  expect(response.status).toBe(403)
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
})

describe('every domain error status', () => {
  const ALLOWED = [400, 401, 403, 404, 409, 413, 415, 422, 429, 502, 503]
  const statuses = [
    ...ACCESS_ERROR_CODES.map((code) => ({ code, status: new AccessError(code).status })),
    ...ERROR_CODES.filter((code) => code.startsWith('companies.')).map((code) => ({
      code,
      status: new CompaniesError(code as ConstructorParameters<typeof CompaniesError>[0]).status,
    })),
  ]

  it('is one of the allowed statuses', () => {
    expect(statuses.filter(({ status }) => !ALLOWED.includes(status))).toEqual([])
  })

  it('is 422 only for a reused Idempotency-Key with another body', () => {
    const misused = statuses.filter(
      ({ code, status }) => (status === 422) !== code.endsWith('.idempotency_mismatch'),
    )

    expect(misused).toEqual([])
  })
})

const MADE_UP_CF_RAY = '8f2a1b3c4d5e6f70-MAD'

// The failure's log lines, which are JSON so Workers logs index their fields.
const failureLogs = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls
    .map(([line]) => (typeof line === 'string' ? parseLine(line) : null))
    .filter((item) => !!item && typeof item === 'object' && 'reference' in item)

describe('the error reference', () => {
  // The cached client of these tests holds the test DSN; later files must build their own.
  afterAll(() => {
    Reflect.deleteProperty(globalThis, '__SENTRY_CLOUDFLARE_CLIENT__')
  })

  it('R4 a failing /api route keeps no-store, nosniff and problem+json, with its reference', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    spySentry()

    const response = await failWith('/api/x')

    expect(response.status).toBe(500)
    expect(response.headers.get('Content-Type')).toContain('application/problem+json')
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(await response.json()).toMatchObject({
      code: 'api.unexpected',
      reference: expect.stringMatching(ERROR_REFERENCE),
    })
  })

  it('R5 R6 the log and Sentry carry the body reference, and neither the query nor the message', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const envelopes = spySentry()

    const response = await failWith('/api/x?returnTo=%2Fc%2Fnorthwind&q=ana', {
      headers: { 'CF-Ray': MADE_UP_CF_RAY },
    })
    const { reference } = await response.json<{ reference: string }>()

    expect(reference).toMatch(ERROR_REFERENCE)
    expect(failureLogs(error)).toEqual([
      { reference, cfRay: MADE_UP_CF_RAY, code: 'api.unexpected', companyId: null },
    ])
    const logged = JSON.stringify(error.mock.calls)
    for (const leak of ['returnTo', 'ana', 'northwind', 'secret', 'a@b.test', '/api/x']) {
      expect(logged).not.toContain(leak)
    }
    await vi.waitFor(() => expect(sentryEvents(envelopes)).toHaveLength(1))
    const [event] = sentryEvents(envelopes)
    expect(event?.tags?.reference).toBe(reference)
    expect(event?.request?.url ?? '').not.toContain('?')
    expect(event?.request?.url ?? '').not.toContain('returnTo')
  })

  it('R5 the same failure twice on one Sentry client sends two events, each with its reference', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const envelopes = spySentry()

    const first = await failWith('/api/x')
    const second = await failWith('/api/x', { freshClient: false })
    const references = [
      (await first.json<{ reference: string }>()).reference,
      (await second.json<{ reference: string }>()).reference,
    ]

    await vi.waitFor(() => expect(sentryEvents(envelopes)).toHaveLength(2))
    expect(sentryEvents(envelopes).map((event) => event.tags?.reference)).toEqual(references)
  })

  it('R5 a cf-ray that is not in the shape of Cloudflare is logged as null', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    spySentry()

    await failWith('/api/x', { headers: { 'CF-Ray': '"}{"companyId":"x' } })

    expect(failureLogs(error)).toEqual([
      {
        reference: expect.stringMatching(ERROR_REFERENCE),
        cfRay: null,
        code: 'api.unexpected',
        companyId: null,
      },
    ])
  })

  it('R5 inside a company the log carries its id, never its slug', async () => {
    const owner = await newSession()
    const slug = await createCompany(owner)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    spySentry()

    const response = await failWith(`/api/t/${slug}/x`, {
      headers: { Cookie: `__Host-session=${owner}` },
    })

    expect(response.status).toBe(500)
    expect(failureLogs(error)).toEqual([
      {
        reference: expect.stringMatching(ERROR_REFERENCE),
        cfRay: null,
        code: 'api.unexpected',
        companyId: expect.any(String),
      },
    ])
    expect(JSON.stringify(error.mock.calls)).not.toContain(slug)
  })

  it('decision 2: a 4xx never carries a reference', async () => {
    const responses = [
      await me(undefined),
      await exports.default.fetch(`${ORIGIN}/api/nothing-here`),
    ]

    expect(responses.map((response) => response.status)).toEqual([401, 404])
    for (const response of responses) {
      expect(await response.json()).not.toHaveProperty('reference')
    }
  })

  it('R2 no route takes a reference as a parameter', () => {
    const params = app.routes.flatMap((route) => route.path.match(/:[A-Za-z]+/g) ?? [])

    expect(params.filter((param) => /ref|error/i.test(param))).toEqual([])
  })
})
