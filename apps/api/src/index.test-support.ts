import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import { type AppEnv, parseCoreEnv, requireMember, requireSession } from '@workampo/core/server'
import { parsedEnv } from '@workampo/server/env/env'
import { errorTracking } from '@workampo/server/error-tracking/sentry-error-tracking'
import { apiOnError, apiResponseHeaders } from '@workampo/server/http/api-behaviour'
import { clientVersionLog } from '@workampo/server/http/client-version/client-version-log'
import { newEmail } from '@workampo/server/testing/api-requests'
import { Hono } from 'hono'
import { expect, vi } from 'vitest'
import { sessionToken, signIn } from '../test/api-requests'

export const ORIGIN = 'https://app.test'

export async function newSession() {
  return sessionToken(await signIn({ email: newEmail() }))
}

export async function createCompany(token: string) {
  const slug = `contract-${crypto.randomUUID().slice(0, 8)}`
  const response = await exports.default.fetch(`${ORIGIN}/api/companies`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({
      name: 'Northwind Logistics',
      slug,
      defaultLanguage: 'es',
      userName: 'Ana',
    }),
  })
  expect(response.status).toBe(201)

  return slug
}

// Ticket 93: the error reference (ADR-0098 point 11). A made-up DSN on a test
// domain; the spied fetch answers it, so nothing leaves the test (ADR-0101).
export const TEST_DSN = 'https://public@sentry.test/1'

// Wired like index.ts, plus routes that fail with personal data in the message.
function failingApp() {
  const failing = new Hono<AppEnv>()
  failing.use(errorTracking(failing))
  failing.use(clientVersionLog)
  failing.use('/api/*', apiResponseHeaders)
  failing.use('/api/*', parsedEnv(parseCoreEnv))
  failing.use('/api/t/:slug/*', requireSession, requireMember)
  failing.get('/api/x', () => {
    throw new Error('secret a@b.test')
  })
  failing.get('/api/t/:slug/x', () => {
    throw new Error('secret a@b.test')
  })
  failing.get('/invite/:token', (c) => {
    throw new Error(`no page for ${c.req.url}`)
  })
  failing.onError(apiOnError)

  return failing
}

export async function failWith(
  path: string,
  {
    headers = {},
    freshClient = true,
    environment = env.ENVIRONMENT,
  }: { headers?: Record<string, string>; freshClient?: boolean; environment?: string } = {},
) {
  // Sentry caches one client per isolate under this key; an earlier test's has no DSN and would win.
  if (freshClient) Reflect.deleteProperty(globalThis, '__SENTRY_CLOUDFLARE_CLIENT__')
  const ctx = createExecutionContext()
  const response = await failingApp().request(
    `${ORIGIN}${path}`,
    { headers },
    { ...env, ENVIRONMENT: environment, SENTRY_DSN: TEST_DSN },
    ctx,
  )
  await waitOnExecutionContext(ctx)

  return response
}

// The bodies sent to the test DSN's host; any other fetch goes through.
export function spySentry() {
  const realFetch = globalThis.fetch.bind(globalThis)
  const envelopes: string[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input, init)
    if (new URL(request.url).hostname !== 'sentry.test') return realFetch(input, init)
    envelopes.push(await request.text())

    return new Response('{}')
  })

  return envelopes
}

type SentryEvent = { tags?: Record<string, unknown>; request?: { url?: string } }

export const parseLine = (line: string): unknown => {
  try {
    return JSON.parse(line)
  } catch {
    return null
  }
}

// An envelope is a header line, then item header and payload lines; the event has an exception.
export const sentryEvents = (envelopes: string[]) =>
  envelopes
    .flatMap((envelope) => envelope.split('\n').map(parseLine))
    .filter(
      (item): item is SentryEvent => !!item && typeof item === 'object' && 'exception' in item,
    )
