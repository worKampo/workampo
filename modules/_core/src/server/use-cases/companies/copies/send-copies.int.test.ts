import { env } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSession } from '../creation/create-company/create-company.test-support'
import {
  companyRow,
  memberCopy,
  personWithCompanies,
  rootCopy,
  userRow,
} from './copies.rows.test-support'
import {
  COPIES_QUEUE,
  consume,
  recordingQueue,
  SHARD,
  sendCompanyCopy,
  sendPersonCopies,
  T2,
} from './copies.test-support'

// Ticket #455, E11 and E15 (ADR-0095 point 5, ADR-0096): the producer reads the person (or the company)
// in DB_GLOBAL and sends one message per shard of their memberships to the `COPIES` queue, with the new
// value and the date of the change (`core_users.updated_at`, `core_companies.updated_at`).
// First wave: `send-copies.logic.ts` and the queue binding do not exist yet.

function withQueue(options?: { fail?: boolean }) {
  const recorder = recordingQueue(options)
  const bindings = { ...env, COPIES: recorder.queue }

  return { ...recorder, bindings }
}

describe('sendPersonCopies', () => {
  it.fails('@id:companies-455-5 two companies of mine in the same shard leave one message, with my current data and its date', async () => {
    const ana = await personWithCompanies(2)
    const email = newEmail()
    await env.DB_GLOBAL.prepare(
      'UPDATE core_users SET name = ?, email = ?, avatar_key = ?, updated_at = ? WHERE id = ?',
    )
      .bind('Ana Ruiz', email, 'avatars/ana.png', T2, ana.userId)
      .run()
    const user = await userRow(ana.userId)
    const queue = withQueue()

    await sendPersonCopies(queue.bindings, ana.userId)

    expect(queue.sent).toEqual([
      {
        kind: 'person',
        shardId: SHARD,
        userId: ana.userId,
        name: 'Ana Ruiz',
        email,
        avatarKey: 'avatars/ana.png',
        altKey: user?.alt_key,
        changedAt: T2,
      },
    ])
  })

  it.fails('@id:companies-455-5 a person with no company sends nothing', async () => {
    const { userId } = await newSession()
    const queue = withQueue()

    await sendPersonCopies(queue.bindings, userId)

    expect(queue.sent).toEqual([])
  })

  it.fails('@id:companies-455-5 what the producer sends, the consumer applies to my members', async () => {
    const ana = await personWithCompanies(2)
    await env.DB_GLOBAL.prepare('UPDATE core_users SET name = ?, updated_at = ? WHERE id = ?')
      .bind('Ana María Núñez 日本', T2, ana.userId)
      .run()
    const queue = withQueue()

    await sendPersonCopies(queue.bindings, ana.userId)
    await consume(COPIES_QUEUE, queue.sent)

    for (const company of ana.companies)
      expect(await memberCopy(company.id, ana.userId)).toMatchObject({
        name: 'Ana María Núñez 日本',
        copied_at: T2,
      })
  })
})

describe('sendCompanyCopy', () => {
  it.fails('@id:companies-455-9 a company leaves one message for its shard, with its name, logo and date', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const tenantId = company?.id ?? ''
    await env.DB_GLOBAL.prepare(
      'UPDATE core_companies SET name = ?, logo_key = ?, updated_at = ? WHERE id = ?',
    )
      .bind('Northwind Global', 'logos/northwind.png', T2, tenantId)
      .run()
    const queue = withQueue()

    await sendCompanyCopy(queue.bindings, tenantId)

    expect(queue.sent).toEqual([
      {
        kind: 'company',
        shardId: SHARD,
        tenantId,
        name: 'Northwind Global',
        logoKey: 'logos/northwind.png',
        changedAt: (await companyRow(tenantId))?.updated_at,
      },
    ])

    await consume(COPIES_QUEUE, queue.sent)
    expect(await rootCopy(tenantId)).toEqual({
      name: 'Northwind Global',
      logo_key: 'logos/northwind.png',
      copied_at: T2,
    })
  })
})
