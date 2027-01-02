import {
  createExecutionContext,
  createMessageBatch,
  createScheduledController,
  getQueueResult,
  waitOnExecutionContext,
} from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import type { AppEnv } from '@workampo/core/server'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import worker from './index'
import { createCompany, newSession, ORIGIN } from './index.test-support'

// Ticket #455, E12 to E14 (ADR-0096): the Worker hands each batch to the copies consumer by its queue,
// `copies-<env>` or its dead-letter queue `copies-dlq-<env>` (which also starts with `copies-`), and its
// daily scheduled() runs the reconcile beside the other crons. Locally `<env>` is `local`.

const handler: ExportedHandler<AppEnv['Bindings']> = worker

// Dates after anything written with the real clock.
const T2 = '2099-01-02T00:00:00.000Z'

async function personInACompany() {
  const token = await newSession()
  const slug = await createCompany(token)
  const meResponse = await exports.default.fetch(`${ORIGIN}/api/me`, {
    headers: { Cookie: `__Host-session=${token}` },
  })
  const { id: userId } = await meResponse.json<{ id: string }>()
  const company = await env.DB_GLOBAL.prepare('SELECT id FROM core_company WHERE slug = ?')
    .bind(slug)
    .first<{ id: string }>()

  return { userId, tenantId: company?.id ?? '' }
}

const shardName = async (tenantId: string, userId: string) =>
  (
    await env.DB_SHARD_1.prepare('SELECT name FROM core_member WHERE tenant_id = ? AND user_id = ?')
      .bind(tenantId, userId)
      .first<{ name: string | null }>()
  )?.name

const personMessage = (userId: string, name: string) => ({
  kind: 'person',
  shardId: 'shard-1',
  userId,
  name,
  email: newEmail(),
  avatarKey: null,
  altKey: null,
  changedAt: T2,
})

async function deliver(queue: string, body: unknown) {
  if (!handler.queue) throw new Error('the Worker has no queue() handler')
  const id = crypto.randomUUID()
  const batch = createMessageBatch(queue, [{ id, timestamp: new Date(), attempts: 1, body }])
  const ctx = createExecutionContext()
  await handler.queue(batch, env, ctx)

  return { id, result: await getQueueResult(batch, ctx) }
}

describe('the Worker queue() handler', () => {
  it('@id:companies-455-6 a batch of copies-local reaches the consumer and writes the copy', async () => {
    const { userId, tenantId } = await personInACompany()

    const { id, result } = await deliver('copies-local', personMessage(userId, 'Ana Ruiz'))

    expect(result.explicitAcks).toEqual([id])
    expect(await shardName(tenantId, userId)).toBe('Ana Ruiz')
  })

  it('@id:companies-455-7 a batch of copies-dlq-local is stored as dead letters, not applied', async () => {
    const { userId, tenantId } = await personInACompany()

    const { id, result } = await deliver('copies-dlq-local', personMessage(userId, 'Ana Ruiz'))

    expect(result.explicitAcks).toEqual([id])
    expect(await shardName(tenantId, userId)).toBe('Ana')
    const stored = await env.DB_GLOBAL.prepare(
      'SELECT COUNT(*) AS n FROM core_dead_letter WHERE body LIKE ?',
    )
      .bind(`%${userId}%`)
      .first<{ n: number }>()
    expect(stored?.n).toBe(1)
  })
})

describe('the Worker scheduled() handler', () => {
  it('@id:companies-455-8 the daily cron brings a copy behind DB_GLOBAL up to date', async () => {
    const { userId, tenantId } = await personInACompany()
    await env.DB_GLOBAL.prepare('UPDATE core_user SET name = ?, updated_at = ? WHERE id = ?')
      .bind('Ana Ruiz', T2, userId)
      .run()
    if (!handler.scheduled) throw new Error('the Worker has no scheduled() handler')

    const ctx = createExecutionContext()
    await handler.scheduled(createScheduledController({ scheduledTime: new Date() }), env, ctx)
    await waitOnExecutionContext(ctx)

    expect(await shardName(tenantId, userId)).toBe('Ana Ruiz')
  })

  it('@id:companies-414-12 the daily cron ends a removal left halfway', async () => {
    const { tenantId } = await personInACompany()
    const { userId } = await personInACompany()
    const at = '2020-01-01T00:00:00.000Z'
    await env.DB_GLOBAL.prepare(
      "INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'leaving', NULL, ?, ?, ?)",
    )
      .bind(crypto.randomUUID(), tenantId, userId, at, at, userId)
      .run()
    if (!handler.scheduled) throw new Error('the Worker has no scheduled() handler')

    const ctx = createExecutionContext()
    await handler.scheduled(createScheduledController({ scheduledTime: new Date() }), env, ctx)
    await waitOnExecutionContext(ctx)

    const left = await env.DB_GLOBAL.prepare(
      'SELECT id FROM core_user_membership WHERE tenant_id = ? AND user_id = ?',
    )
      .bind(tenantId, userId)
      .first()
    expect(left).toBeNull()
  })

  it('@id:access-849-4 the daily cron deletes the old sign-in attempts', async () => {
    const { userId } = await personInACompany()
    await env.DB_GLOBAL.prepare(
      "INSERT INTO core_user_sign_in_attempt (id, user_id, method, status, created_at) VALUES ('old', ?, 'code', 'pending', '2020-01-01T00:00:00.000Z')",
    )
      .bind(userId)
      .run()
    if (!handler.scheduled) throw new Error('the Worker has no scheduled() handler')

    const ctx = createExecutionContext()
    await handler.scheduled(createScheduledController({ scheduledTime: new Date() }), env, ctx)
    await waitOnExecutionContext(ctx)

    const { results } = await env.DB_GLOBAL.prepare(
      'SELECT status FROM core_user_sign_in_attempt WHERE user_id = ?',
    )
      .bind(userId)
      .all()
    // The one of entering just now stays.
    expect(results).toEqual([{ status: 'entered' }])
  })
})
