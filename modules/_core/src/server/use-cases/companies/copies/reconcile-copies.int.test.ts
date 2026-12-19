import { env } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import {
  captureLogs,
  deadLetters,
  memberCopy,
  personWithCompanies,
  rootCopy,
  setCopiedAt,
} from './copies.rows.test-support'
import {
  companyMessage,
  consume,
  DEAD_LETTER_QUEUE,
  newPersonMessageFor,
  reconcileCopies,
  T1,
  T2,
  T3,
} from './copies.test-support'

// Ticket #455, E13, E14 and E15 (ADR-0095 point 5, ADR-0096): the daily reconcile, from scheduled().
// (1) Replays the dead letters kept in DB_GLOBAL `core_dead_letters` and deletes each one applied; deletes
// those older than 7 days, reporting their count, never their body. (2) Brings up to date every shard copy
// older than its source in DB_GLOBAL, whether or not a message was ever sent. (3) The index row
// (`core_memberships`) takes the shard member's status and strongest role on the root where they differ.
// First wave: `reconcile-copies.logic.ts` and the migrations do not exist yet.

const DAY = 24 * 60 * 60 * 1000

const setUser = (userId: string, fields: { name: string; email: string; updatedAt: string }) =>
  env.DB_GLOBAL.prepare('UPDATE core_users SET name = ?, email = ?, updated_at = ? WHERE id = ?')
    .bind(fields.name, fields.email, fields.updatedAt, userId)
    .run()

const setCompany = (
  tenantId: string,
  fields: { name: string; logoKey: string | null; updatedAt: string },
) =>
  env.DB_GLOBAL.prepare(
    'UPDATE core_companies SET name = ?, logo_key = ?, updated_at = ? WHERE id = ?',
  )
    .bind(fields.name, fields.logoKey, fields.updatedAt, tenantId)
    .run()

const ageDeadLetters = (id: string, createdAt: Date) =>
  env.DB_GLOBAL.prepare('UPDATE core_dead_letters SET created_at = ? WHERE body LIKE ?')
    .bind(createdAt.toISOString(), `%${id}%`)
    .run()

describe('reconcileCopies, the dead letters', () => {
  it.fails('@id:companies-455-7 a stored person message is applied and then deleted', async () => {
    const ana = await personWithCompanies(2)
    const message = await newPersonMessageFor(ana.userId, { name: 'Ana Ruiz', changedAt: T2 })
    await consume(DEAD_LETTER_QUEUE, [message])
    expect((await deadLetters(ana.userId)).results).toHaveLength(1)

    await reconcileCopies(env)

    for (const company of ana.companies)
      expect(await memberCopy(company.id, ana.userId)).toMatchObject({
        name: 'Ana Ruiz',
        email: message.email,
        copied_at: T2,
      })
    expect((await deadLetters(ana.userId)).results).toEqual([])
  })

  it.fails('@id:companies-455-7 a stored message older than the copy changes nothing and is deleted', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const tenantId = company?.id ?? ''
    await setCopiedAt({ tenantId, userId: ana.userId }, T2)
    const before = await memberCopy(tenantId, ana.userId)
    await consume(DEAD_LETTER_QUEUE, [
      await newPersonMessageFor(ana.userId, { name: 'Ana Vieja', changedAt: T1 }),
    ])

    await reconcileCopies(env)

    expect(await memberCopy(tenantId, ana.userId)).toEqual(before)
    expect((await deadLetters(ana.userId)).results).toEqual([])
  })

  it.fails('@id:companies-455-7 a stored message that still fails is kept for 7 days, then deleted, and no log carries its body', async () => {
    const recent = await personWithCompanies(1)
    const old = await personWithCompanies(1)
    const secretName = `Ana ${crypto.randomUUID()}`
    const unknownShard = { shardId: 'shard-999', name: secretName }
    const now = new Date()
    await consume(DEAD_LETTER_QUEUE, [
      await newPersonMessageFor(recent.userId, unknownShard),
      await newPersonMessageFor(old.userId, unknownShard),
    ])
    await ageDeadLetters(recent.userId, new Date(now.getTime() - 6 * DAY))
    await ageDeadLetters(old.userId, new Date(now.getTime() - 8 * DAY))
    const logs = captureLogs()

    try {
      await reconcileCopies(env, now)

      expect((await deadLetters(recent.userId)).results).toHaveLength(1)
      expect((await deadLetters(old.userId)).results).toEqual([])
      expect(logs.text()).not.toContain(secretName)
    } finally {
      logs.restore()
    }
  })
})

describe('reconcileCopies, a copy behind DB_GLOBAL', () => {
  it.fails('@id:companies-455-8 a member copy older than my data is brought up to date with no message sent', async () => {
    const ana = await personWithCompanies(2)
    const email = newEmail()
    await setUser(ana.userId, { name: 'Ana Ruiz', email, updatedAt: T2 })

    await reconcileCopies(env)

    for (const company of ana.companies)
      expect(await memberCopy(company.id, ana.userId)).toMatchObject({
        name: 'Ana Ruiz',
        email,
        copied_at: T2,
      })
  })

  it.fails('@id:companies-455-8 a copy as new as my data, or newer, is left as it is', async () => {
    const ana = await personWithCompanies(2)
    const [same, newer] = ana.companies
    const sameId = same?.id ?? ''
    const newerId = newer?.id ?? ''
    await setUser(ana.userId, { name: 'Ana Ruiz', email: newEmail(), updatedAt: T2 })
    await setCopiedAt({ tenantId: sameId, userId: ana.userId }, T2)
    await setCopiedAt({ tenantId: newerId, userId: ana.userId }, T3)
    const beforeSame = await memberCopy(sameId, ana.userId)
    const beforeNewer = await memberCopy(newerId, ana.userId)
    const stale = await personWithCompanies(1)
    await setUser(stale.userId, { name: 'Bea Gil', email: newEmail(), updatedAt: T2 })

    await reconcileCopies(env)

    expect(await memberCopy(sameId, ana.userId)).toEqual(beforeSame)
    expect(await memberCopy(newerId, ana.userId)).toEqual(beforeNewer)
    expect(await memberCopy(stale.companies[0]?.id ?? '', stale.userId)).toMatchObject({
      name: 'Bea Gil',
    })
  })

  it.fails('@id:companies-455-8 the index row takes the status and the strongest role of the shard member', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const tenantId = company?.id ?? ''
    await env.DB_GLOBAL.prepare(
      "UPDATE core_memberships SET status = 'active', main_role = NULL WHERE tenant_id = ? AND user_id = ?",
    )
      .bind(tenantId, ana.userId)
      .run()
    await env.DB_SHARD_1.prepare(
      "UPDATE core_members SET status = 'suspended' WHERE tenant_id = ? AND user_id = ?",
    )
      .bind(tenantId, ana.userId)
      .run()

    await reconcileCopies(env)

    expect(
      await env.DB_GLOBAL.prepare(
        'SELECT status, main_role FROM core_memberships WHERE tenant_id = ? AND user_id = ?',
      )
        .bind(tenantId, ana.userId)
        .first(),
    ).toEqual({ status: 'suspended', main_role: 'owner' })
  })
})

describe('reconcileCopies, the root unit of a company', () => {
  it.fails('@id:companies-455-9 a root unit older than its company takes the name and the logo with no message sent', async () => {
    const ana = await personWithCompanies(2)
    const [company, other] = ana.companies
    const tenantId = company?.id ?? ''
    const otherRoot = await rootCopy(other?.id ?? '')
    await setCompany(tenantId, {
      name: 'Northwind Global',
      logoKey: 'logos/northwind.png',
      updatedAt: T2,
    })

    await reconcileCopies(env)

    expect(await rootCopy(tenantId)).toEqual({
      name: 'Northwind Global',
      logo_key: 'logos/northwind.png',
      copied_at: T2,
    })
    expect(await rootCopy(other?.id ?? '')).toMatchObject({ name: otherRoot?.name })
  })

  it.fails('@id:companies-455-9 a stored company message is applied to the root unit and then deleted', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const tenantId = company?.id ?? ''
    await consume(DEAD_LETTER_QUEUE, [
      companyMessage(tenantId, { name: 'Northwind Global', logoKey: null, changedAt: T2 }),
    ])

    await reconcileCopies(env)

    expect(await rootCopy(tenantId)).toEqual({
      name: 'Northwind Global',
      logo_key: null,
      copied_at: T2,
    })
    expect((await deadLetters(tenantId)).results).toEqual([])
  })
})
