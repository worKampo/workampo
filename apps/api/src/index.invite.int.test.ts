import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import { newEmail, newIp } from '@workampo/server/testing/api-requests'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sessionToken, signIn } from '../test/api-requests'
import { app } from './index'
import {
  createCompany,
  failWith,
  newSession,
  ORIGIN,
  sentryEvents,
  spySentry,
  TEST_DSN,
} from './index.test-support'

// Ticket 412: the address of an invitation, which is the way into a company.

const TOKEN = 'Abc-_123'.repeat(8)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('@id:companies-412-8 the page of an invitation', () => {
  for (const [what, path] of [
    ['a complete link', `/invite/${TOKEN}`],
    ['a link cut short', '/invite/abc'],
    ['the way back from Google, with no link in it', '/invite/'],
  ] as const)
    it(`${what} answers with the app, and nobody else learns or keeps the address`, async () => {
      const response = await exports.default.fetch(`${ORIGIN}${path}`, { redirect: 'manual' })

      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toContain('text/html')
      expect(response.headers.get('Referrer-Policy')).toBe('no-referrer')
      expect(response.headers.get('Cache-Control')).toBe('no-store')
      expect(response.headers.get('X-Robots-Tag')).toBe('noindex')
      expect(await response.text()).toContain('id="root"')
    })
})

describe('@id:companies-412-15 an error at the link of an invitation', () => {
  it('reaches error tracking without the link', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const envelopes = spySentry()

    const response = await failWith(`/invite/${TOKEN}`, { environment: 'prod' })

    expect(response.status).toBe(500)
    // The event of a page leaves once its answer is read, as a browser does.
    await response.text()
    await vi.waitFor(() => expect(sentryEvents(envelopes)).toHaveLength(1))
    expect(envelopes.join('\n')).toContain('/invite/[link]')
    expect(envelopes.join('\n')).not.toContain(TOKEN)
  })

  // The database itself refuses a query that carries the link: opening fails on reading, accepting on writing.
  for (const [action, table] of [
    ['open', 'core_invitation'],
    ['accept', 'core_audit_events'],
  ] as const)
    it(`${action}: a failed query of the API does not carry it either`, async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { token, session } = await invited()
      const envelopes = spySentry()

      const response = await withoutTable(table, () => callLink(action, { token, session }))

      expect(response.status).toBe(500)
      await vi.waitFor(() => expect(sentryEvents(envelopes)).toHaveLength(1))
      // It is the failure meant here, not one before it.
      expect(envelopes.join('\n')).toContain(table)
      expect(envelopes.join('\n')).not.toContain(token)
    })
})

// Someone with a name and a session, invited to a company.
async function invited() {
  const owner = await newSession()
  const slug = await createCompany(owner)
  const company = await env.DB_GLOBAL.prepare('SELECT id FROM core_companies WHERE slug = ?')
    .bind(slug)
    .first<{ id: string }>()
  const email = newEmail()
  const session = sessionToken(await signIn({ email }))
  await env.DB_GLOBAL.prepare("UPDATE core_users SET name = 'Ana' WHERE email = ?")
    .bind(email)
    .run()
  const created = await exports.default.fetch(`${ORIGIN}/api/t/${slug}/invitations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${owner}`,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({ items: [{ email, roleKey: 'member', unitId: company?.id }] }),
  })
  expect(created.status).toBe(201)
  const row = await env.DB_SHARD_1.prepare('SELECT token FROM core_invitation WHERE tenant_id = ?')
    .bind(company?.id)
    .first<{ token: string }>()
  if (!row) throw new Error('the invitation was not kept')

  return { token: row.token, session }
}

async function withoutTable<T>(table: string, run: () => Promise<T>) {
  await env.DB_SHARD_1.prepare(`ALTER TABLE ${table} RENAME TO hidden_table`).run()
  try {
    return await run()
  } finally {
    await env.DB_SHARD_1.prepare(`ALTER TABLE hidden_table RENAME TO ${table}`).run()
  }
}

async function callLink(
  action: 'open' | 'accept',
  { token, session }: { token: string; session: string | undefined },
) {
  // As in failWith: an earlier client of the isolate has no DSN and would win.
  Reflect.deleteProperty(globalThis, '__SENTRY_CLOUDFLARE_CLIENT__')
  const ctx = createExecutionContext()
  const response = await app.request(
    `${ORIGIN}/api/invitations/${action}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': newIp(),
        Origin: ORIGIN,
        Cookie: `__Host-session=${session}`,
      },
      body: JSON.stringify({ token }),
    },
    { ...env, SENTRY_DSN: TEST_DSN },
    ctx,
  )
  await waitOnExecutionContext(ctx)

  return response
}
