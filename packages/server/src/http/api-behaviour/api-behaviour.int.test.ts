import { ERROR_REFERENCE } from '@workampo/protocol/api-errors'
import { Hono } from 'hono'
import { expect, it, vi } from 'vitest'
import type { AppEnv } from '../../env/env.app-env'
import { apiOnError } from './api-behaviour'

it('an unexpected error outside /api keeps the plain 500', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const app = new Hono<AppEnv>()
    .get('/boom', () => {
      throw new Error('boom')
    })
    .onError(apiOnError)

  const response = await app.request('/boom')

  expect(response.status).toBe(500)
  expect(await response.text()).toBe('Internal Server Error')
})

// Ticket 93: the error reference of every unexpected failure (ADR-0098 point 11).

function failingApp() {
  return new Hono<AppEnv>()
    .get('/api/boom', () => {
      throw new Error('secret a@b.test')
    })
    .get('/auth/boom', () => {
      throw new Error('secret a@b.test')
    })
    .onError(apiOnError)
}

// The failure's log lines, which are JSON so Workers logs index their fields.
function failureLogs(spy: { mock: { calls: unknown[][] } }) {
  return spy.mock.calls.flatMap(([line]) => {
    if (typeof line !== 'string') return []
    try {
      const parsed: unknown = JSON.parse(line)
      return parsed && typeof parsed === 'object' && 'reference' in parsed ? [parsed] : []
    } catch {
      return []
    }
  })
}

it('R3 the 500 under /api has exactly type, title, status, code and reference, and no detail', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})

  const response = await failingApp().request('/api/boom')
  const text = await response.text()
  const body = JSON.parse(text)

  expect(response.status).toBe(500)
  expect(Object.keys(body).sort()).toEqual(['code', 'reference', 'status', 'title', 'type'])
  expect(body).toMatchObject({
    type: 'about:blank',
    title: 'Internal Server Error',
    status: 500,
    code: 'api.unexpected',
  })
  expect(body.reference).toMatch(ERROR_REFERENCE)
  for (const leak of ['secret', 'a@b.test', '/api/boom', 'at ', 'stack', 'detail']) {
    expect(text).not.toContain(leak)
  }
  expect(error).toHaveBeenCalled()
})

it('R1 two identical failures get different references', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const app = failingApp()

  const first = await (await app.request('/api/boom')).json<{ reference: string }>()
  const second = await (await app.request('/api/boom')).json<{ reference: string }>()

  expect(first.reference).toMatch(ERROR_REFERENCE)
  expect(second.reference).toMatch(ERROR_REFERENCE)
  expect(first.reference).not.toBe(second.reference)
})

it('R6 the body and the log carry the same reference, once per failure', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})

  const body = await (await failingApp().request('/api/boom')).json<{ reference: string }>()
  const logs = failureLogs(error)

  expect(logs).toHaveLength(1)
  expect(logs[0]).toMatchObject({ reference: body.reference })
})

it('W2 a 500 outside /api stays generic text/plain, and its reference is still logged', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})

  const response = await failingApp().request('/auth/boom?returnTo=/c/northwind')
  const text = await response.text()

  expect(response.status).toBe(500)
  expect(response.headers.get('Content-Type')).toContain('text/plain')
  expect(text).toBe('Internal Server Error')
  for (const leak of ['/auth/boom', 'returnTo', 'northwind', 'secret', 'a@b.test']) {
    expect(text).not.toContain(leak)
  }
  const logs = failureLogs(error)
  expect(logs).toHaveLength(1)
  expect(logs[0]).toMatchObject({ reference: expect.stringMatching(ERROR_REFERENCE) })
})

// Note 661: the cause of a local 500, in the console.

function wrappedFailureApp() {
  return new Hono<AppEnv>()
    .get('/api/boom', () => {
      throw new Error('query failed for a@b.test', {
        cause: new Error('D1_ERROR: database is locked'),
      })
    })
    .onError(apiOnError)
}

async function failWith(environment: string | undefined) {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  error.mockClear()
  const env = environment === undefined ? {} : { ENVIRONMENT: environment }
  const response = await wrappedFailureApp().request('/api/boom', {}, env)
  const body = await response.json<Record<string, unknown>>()

  return { body, lines: error.mock.calls.map(([line]) => String(line)) }
}

it('in local, the console also has the error, its stack and its cause, under the same reference', async () => {
  const { body, lines } = await failWith('local')

  expect(lines).toHaveLength(2)
  const [, detail = ''] = lines
  expect(detail.startsWith(`${body.reference}\nError: query failed for a@b.test\n`)).toBe(true)
  expect(detail).toContain('\n    at ')
  expect(detail).toContain('\ncaused by: Error: D1_ERROR: database is locked\n')
})

it.each(['stg', 'prod', '', undefined])(
  'with ENVIRONMENT %s, the console has only the reference line',
  async (environment) => {
    const { body, lines } = await failWith(environment)

    expect(lines).toHaveLength(1)
    expect(JSON.parse(lines[0] ?? '')).toEqual({
      reference: body.reference,
      cfRay: null,
      code: 'api.unexpected',
      companyId: null,
    })
    expect(lines[0]).not.toContain('a@b.test')
  },
)

it('the answer is the same in every environment', async () => {
  const { body: local } = await failWith('local')
  const { body: prod } = await failWith('prod')

  expect({ ...local, reference: '' }).toEqual({ ...prod, reference: '' })
})
