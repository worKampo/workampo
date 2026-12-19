import { env, exports } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import type { VerifiedIdentity } from '#domain/_shared/identity'
import { me, sessionToken, signIn } from '../access.test-support'
import { completeSignIn } from './complete-sign-in.logic'

// Ticket #455, E11 (ADR-0095 point 5): signing in with a new verified email changes my email in DB_GLOBAL
// and sends the copies of my data to the `COPIES` queue, one message per shard of my companies. A send
// that fails does not fail the sign-in: the daily reconcile fixes the copy. First wave: the producer and
// the queue do not exist yet. Self-contained: access uses only the top-level files of companies.

const SHARD = 'shard-1'

function newIdentity(): VerifiedIdentity {
  const id = crypto.randomUUID()

  return {
    provider: 'workos',
    subject: `user_${id}`,
    email: `copies-${id}@example.com`,
    isEmailVerified: true,
  }
}

// A queue that records what is sent to it; `fail` makes every send throw.
function withQueue({ fail = false }: { fail?: boolean } = {}) {
  const sent: unknown[] = []
  let attempts = 0
  const metrics = { backlogCount: 0, backlogBytes: 0 }
  const queue: Queue = {
    metrics: async () => metrics,
    send: async (body) => {
      attempts++
      if (fail) throw new Error('queue unavailable')
      sent.push(body)

      return { metadata: { metrics } }
    },
    sendBatch: async (messages) => {
      attempts++
      if (fail) throw new Error('queue unavailable')
      for (const { body } of messages) sent.push(body)

      return { metadata: { metrics } }
    },
  }
  const bindings = { ...env, COPIES: queue }

  return { bindings, sent, attempts: () => attempts }
}

async function createCompany(token: string) {
  const response = await exports.default.fetch('https://app.test/api/companies', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({
      name: 'Northwind Logistics',
      slug: `northwind-${crypto.randomUUID().slice(0, 8)}`,
      defaultLanguage: 'es',
      userName: 'Bea',
    }),
  })
  expect(response.status).toBe(201)

  return (await response.json<{ id: string }>()).id
}

// Makes `userId` an active member of `tenantId`, as an invitation would: the index row and the shard member.
async function addMember(tenantId: string, userId: string) {
  const id = crypto.randomUUID()
  const at = '2026-12-19T00:00:00.000Z'
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_memberships (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', 'member', ?, ?, ?)",
  )
    .bind(id, tenantId, userId, at, at, userId)
    .run()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_members (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', NULL, ?, NULL, NULL, ?, ?, ?, ?)",
  )
    .bind(id, tenantId, userId, newEmail(), at, at, at, userId)
    .run()
}

// I am a member of two companies of another person, both in shard-1.
async function memberOfTwoCompanies() {
  const identity = newIdentity()
  const { user } = await completeSignIn(env, { identity })
  const owner = sessionToken(await signIn({ email: newEmail() }))
  expect((await me(owner)).status).toBe(200)
  for (const tenantId of [await createCompany(owner), await createCompany(owner)])
    await addMember(tenantId, user.id)

  return { identity, userId: user.id }
}

const userRow = (userId: string) =>
  env.DB_GLOBAL.prepare('SELECT email, updated_at FROM core_users WHERE id = ?')
    .bind(userId)
    .first<{ email: string; updated_at: string }>()

describe('completeSignIn, the copies of my data', () => {
  it.fails('@id:companies-455-5 a new verified email leaves one message for the shard of my two companies, with the new email and its date', async () => {
    const { identity, userId } = await memberOfTwoCompanies()
    const queue = withQueue()
    const email = `renamed-${identity.email}`

    await completeSignIn(queue.bindings, { identity: { ...identity, email } })
    const user = await userRow(userId)

    expect(user?.email).toBe(email)
    expect(queue.sent).toEqual([
      expect.objectContaining({
        kind: 'person',
        shardId: SHARD,
        userId,
        email,
        changedAt: user?.updated_at,
      }),
    ])

    // Signing in again with the same email changes nothing, so it sends nothing.
    await completeSignIn(queue.bindings, { identity: { ...identity, email } })
    expect(queue.sent).toHaveLength(1)
  })

  it.fails('@id:companies-455-5 a send that fails does not fail the sign-in, and the email is still changed', async () => {
    const { identity, userId } = await memberOfTwoCompanies()
    const queue = withQueue({ fail: true })
    const email = `renamed-${identity.email}`

    const { user } = await completeSignIn(queue.bindings, { identity: { ...identity, email } })

    expect(user).toMatchObject({ id: userId, email })
    expect(queue.attempts()).toBeGreaterThan(0)
  })
})
