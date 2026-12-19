import { createExecutionContext, createMessageBatch, getQueueResult } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import type { Bindings } from '../../env'

// Ticket #455, PR 2 (ADR-0095 point 5, ADR-0096): the copy queue. The tests run against local D1 and
// call the consumer and the reconcile directly, as the test pool does not run a queue consumer by itself.

export const COPIES_QUEUE = 'copies-local'
export const DEAD_LETTER_QUEUE = 'copies-dlq-local'
export const SHARD = 'shard-1'

// Dates after anything the tests write with the real clock, so their order is the test's own.
export const T1 = '2099-01-01T00:00:00.000Z'
export const T2 = '2099-01-02T00:00:00.000Z'
export const T3 = '2099-01-03T00:00:00.000Z'

type ConsumeCopies = (batch: MessageBatch<unknown>, env: Bindings) => Promise<void>
type ReconcileCopies = (env: Bindings, now: Date) => Promise<unknown>
type SendPersonCopies = (env: Bindings, userId: string) => Promise<void>
type SendCompanyCopy = (env: Bindings, tenantId: string) => Promise<void>

// The modules T12 writes do not exist yet: they are imported by a path the type checker does not follow,
// so typecheck stays green in the first wave. When they exist, these become static imports.
async function load<T>(path: string): Promise<T> {
  return import(/* @vite-ignore */ path)
}

const consumeCopies = async (batch: MessageBatch<unknown>, bindings: Bindings) =>
  (await load<{ consumeCopies: ConsumeCopies }>('./consume-copies.logic')).consumeCopies(
    batch,
    bindings,
  )

export const reconcileCopies = async (bindings: Bindings, now = new Date()) =>
  (await load<{ reconcileCopies: ReconcileCopies }>('./reconcile-copies.logic')).reconcileCopies(
    bindings,
    now,
  )

export const sendPersonCopies = async (bindings: Bindings, userId: string) =>
  (await load<{ sendPersonCopies: SendPersonCopies }>('./send-copies.logic')).sendPersonCopies(
    bindings,
    userId,
  )

export const sendCompanyCopy = async (bindings: Bindings, tenantId: string) =>
  (await load<{ sendCompanyCopy: SendCompanyCopy }>('./send-copies.logic')).sendCompanyCopy(
    bindings,
    tenantId,
  )

type PersonMessage = {
  kind: 'person'
  shardId: string
  userId: string
  name: string | null
  email: string
  avatarKey: string | null
  altKey: string | null
  changedAt: string
}

type CompanyMessage = {
  kind: 'company'
  shardId: string
  tenantId: string
  name: string
  logoKey: string | null
  changedAt: string
}

const personMessage = (
  userId: string,
  fields: Partial<Omit<PersonMessage, 'kind' | 'userId'>> = {},
): PersonMessage => ({
  kind: 'person',
  shardId: SHARD,
  userId,
  name: 'Ana Ruiz',
  email: newEmail(),
  avatarKey: null,
  altKey: null,
  changedAt: T2,
  ...fields,
})

// A person message for `userId` that carries their own code, as the producer would.
export async function newPersonMessageFor(
  userId: string,
  fields: Partial<Omit<PersonMessage, 'kind' | 'userId'>> = {},
) {
  const user = await env.DB_GLOBAL.prepare('SELECT alt_key FROM core_users WHERE id = ?')
    .bind(userId)
    .first<{ alt_key: string | null }>()

  return personMessage(userId, { altKey: user?.alt_key ?? null, ...fields })
}

export const companyMessage = (
  tenantId: string,
  fields: Partial<Omit<CompanyMessage, 'kind' | 'tenantId'>> = {},
): CompanyMessage => ({
  kind: 'company',
  shardId: SHARD,
  tenantId,
  name: 'Northwind Global',
  logoKey: 'logos/northwind.png',
  changedAt: T2,
  ...fields,
})

// One batch of `bodies` on `queue`, consumed; answers the ids of its messages and what was acked or retried.
export async function consume(queue: string, bodies: unknown[]) {
  const messages = bodies.map((body) => ({
    id: crypto.randomUUID(),
    timestamp: new Date(),
    attempts: 1,
    body,
  }))
  const batch = createMessageBatch(queue, messages)
  const ctx = createExecutionContext()
  await consumeCopies(batch, env)

  return { ids: messages.map(({ id }) => id), result: await getQueueResult(batch, ctx) }
}

// A queue that records what is sent to it; `fail` makes every send throw.
export function recordingQueue({ fail = false }: { fail?: boolean } = {}) {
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

  return { queue, sent, attempts: () => attempts }
}
