import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import { clientVersionLog } from '@workampo/core/server/use-cases/_shared/client-version/client-version-log'
import { parsedEnv } from '@workampo/core/server/use-cases/_shared/env'
import { errorTracking } from '@workampo/core/server/use-cases/_shared/error-tracking/sentry-error-tracking'
import {
  apiOnError,
  apiResponseHeaders,
} from '@workampo/core/server/use-cases/_shared/http/api-behaviour'
import { requireSession } from '@workampo/core/server/use-cases/access/require-session.middleware'
import { requireMember } from '@workampo/core/server/use-cases/companies/require-member.middleware'
import { type AppEnv, parseCoreEnv } from '@workampo/core/server/use-cases/env'
import { Hono } from 'hono'
import { expect, vi } from 'vitest'
import { newEmail, sessionToken, signIn } from '../test/api-requests'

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

// Ticket 93: the error reference (ADR-0078 sections 6 and 8.3, Update). A made-up DSN on a test
// domain; the spied fetch answers it, so nothing leaves the test (ADR-0043).
const TEST_DSN = 'https://public@sentry.test/1'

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
  failing.onError(apiOnError)

  return failing
}

export async function failWith(
  path: string,
  {
    headers = {},
    freshClient = true,
  }: { headers?: Record<string, string>; freshClient?: boolean } = {},
) {
  // Sentry caches one client per isolate under this key; an earlier test's has no DSN and would win.
  if (freshClient) Reflect.deleteProperty(globalThis, '__SENTRY_CLOUDFLARE_CLIENT__')
  const ctx = createExecutionContext()
  const response = await failingApp().request(
    `${ORIGIN}${path}`,
    { headers },
    { ...env, SENTRY_DSN: TEST_DSN },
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
