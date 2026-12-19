import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import {
  addMember,
  captureLogs,
  deadLetters,
  memberCopy,
  personWithCompanies,
  rootCopy,
} from './copies.rows.test-support'
import {
  COPIES_QUEUE,
  companyMessage,
  consume,
  DEAD_LETTER_QUEUE,
  newPersonMessageFor,
  T1,
  T2,
  T3,
} from './copies.test-support'

// Ticket #455, E12, E13 and E15 (ADR-0095 point 5, ADR-0096): the consumer of `copies-<env>` writes each
// message in its shard only when its date is newer than the copy's, touching only the rows of the
// message's person or company; `copies-dlq-<env>` stores each body in DB_GLOBAL `core_dead_letters`.
// First wave: `consume-copies.logic.ts`, the queue and the migrations do not exist yet.

describe('consumeCopies, a person message', () => {
  it.fails('@id:companies-455-6 writes the new name, email, avatar and code in every member of mine in its shard', async () => {
    const ana = await personWithCompanies(2)
    const message = await newPersonMessageFor(ana.userId, {
      name: 'Ana Ruiz',
      avatarKey: 'avatars/ana.png',
    })

    const { ids, result } = await consume(COPIES_QUEUE, [message])

    expect(result.explicitAcks).toEqual(ids)
    expect(result.retryMessages).toEqual([])
    for (const company of ana.companies)
      expect(await memberCopy(company.id, ana.userId)).toEqual({
        name: 'Ana Ruiz',
        email: message.email,
        avatar_key: 'avatars/ana.png',
        alt_key: message.altKey,
        copied_at: T2,
      })
  })

  it.fails('@id:companies-455-6 a repeated message, or another one with the same date, does not change the copy', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const message = await newPersonMessageFor(ana.userId, { name: 'Ana Ruiz' })
    await consume(COPIES_QUEUE, [message])

    const again = await consume(COPIES_QUEUE, [message])
    await consume(COPIES_QUEUE, [{ ...message, name: 'Ana Otra' }])

    expect(again.result.explicitAcks).toEqual(again.ids)
    expect(await memberCopy(company?.id ?? '', ana.userId)).toMatchObject({
      name: 'Ana Ruiz',
      copied_at: T2,
    })
  })

  it.fails('@id:companies-455-6 a late message with an earlier date does not change the copy, also in the same batch', async () => {
    const ana = await personWithCompanies(2)
    const [first, second] = ana.companies
    const current = await newPersonMessageFor(ana.userId, { name: 'Ana Ruiz', changedAt: T2 })
    const late = { ...current, name: 'Ana Vieja', email: 'old@example.com', changedAt: T1 }

    await consume(COPIES_QUEUE, [current])
    const { ids, result } = await consume(COPIES_QUEUE, [late])
    await consume(COPIES_QUEUE, [{ ...current, name: 'Ana Nueva', changedAt: T3 }, late])

    // A late message is applied as a no-op and acked: retrying it would only bring it back.
    expect(result.explicitAcks).toEqual(ids)
    expect(await memberCopy(first?.id ?? '', ana.userId)).toMatchObject({
      name: 'Ana Nueva',
      email: current.email,
      copied_at: T3,
    })
    expect(await memberCopy(second?.id ?? '', ana.userId)).toMatchObject({ name: 'Ana Nueva' })
  })

  it.fails('@id:companies-455-6 touches only the members of the message person, not another member of the same company', async () => {
    const ana = await personWithCompanies(1)
    const bea = await personWithCompanies(1)
    const [anaCompany] = ana.companies
    const [beaCompany] = bea.companies
    await addMember(anaCompany?.id ?? '', bea.userId)
    const beaInAna = await memberCopy(anaCompany?.id ?? '', bea.userId)
    const beaOwn = await memberCopy(beaCompany?.id ?? '', bea.userId)

    await consume(COPIES_QUEUE, [await newPersonMessageFor(ana.userId, { name: 'Ana Ruiz' })])

    expect(await memberCopy(anaCompany?.id ?? '', ana.userId)).toMatchObject({ name: 'Ana Ruiz' })
    expect(await memberCopy(anaCompany?.id ?? '', bea.userId)).toEqual(beaInAna)
    expect(await memberCopy(beaCompany?.id ?? '', bea.userId)).toEqual(beaOwn)
  })

  it.fails('@id:companies-455-6 a unicode name is copied exactly, and an empty name and avatar are copied as empty', async () => {
    const ana = await personWithCompanies(2)
    const [first, second] = ana.companies
    const name = 'Ana María Núñez-Ölçer 日本'

    await consume(COPIES_QUEUE, [await newPersonMessageFor(ana.userId, { name, changedAt: T1 })])
    expect(await memberCopy(first?.id ?? '', ana.userId)).toMatchObject({ name })

    await consume(COPIES_QUEUE, [
      await newPersonMessageFor(ana.userId, { name: null, avatarKey: null, changedAt: T2 }),
    ])
    expect(await memberCopy(second?.id ?? '', ana.userId)).toMatchObject({
      name: null,
      avatar_key: null,
      copied_at: T2,
    })
  })

  it.fails('@id:companies-455-7 a message that cannot be applied is retried, and the rest of its batch is applied and acked', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const valid = await newPersonMessageFor(ana.userId, { name: 'Ana Ruiz' })
    const unknownShard = { ...valid, shardId: 'shard-999' }
    const malformed = { kind: 'person', userId: ana.userId }

    const {
      ids: [unknownId, malformedId, validId],
      result,
    } = await consume(COPIES_QUEUE, [unknownShard, malformed, valid])

    expect(result.retryMessages.map(({ msgId }) => msgId).sort()).toEqual(
      [unknownId, malformedId].sort(),
    )
    expect(result.explicitAcks).toEqual([validId])
    expect(result.ackAll).toBe(false)
    expect(await memberCopy(company?.id ?? '', ana.userId)).toMatchObject({ name: 'Ana Ruiz' })
  })
})

describe('consumeCopies, a company message', () => {
  it.fails('@id:companies-455-9 writes the name and the logo in the root unit of its shard', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const message = companyMessage(company?.id ?? '', {
      name: 'Northwind Global',
      logoKey: 'logos/northwind.png',
    })

    const { ids, result } = await consume(COPIES_QUEUE, [message])

    expect(result.explicitAcks).toEqual(ids)
    expect(await rootCopy(company?.id ?? '')).toEqual({
      name: 'Northwind Global',
      logo_key: 'logos/northwind.png',
      copied_at: T2,
    })
  })

  it.fails('@id:companies-455-9 a repeated or late company message does not change the root unit', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const tenantId = company?.id ?? ''
    const current = companyMessage(tenantId, { name: 'Northwind Global', changedAt: T2 })

    await consume(COPIES_QUEUE, [current])
    await consume(COPIES_QUEUE, [current, { ...current, name: 'Northwind Otra' }])
    await consume(COPIES_QUEUE, [
      { ...current, name: 'Northwind Vieja', logoKey: null, changedAt: T1 },
    ])

    expect(await rootCopy(tenantId)).toEqual({
      name: 'Northwind Global',
      logo_key: current.logoKey,
      copied_at: T2,
    })
  })

  it.fails('@id:companies-455-9 touches only the root unit of its company: not its other units, not another company', async () => {
    const ana = await personWithCompanies(2)
    const [company, other] = ana.companies
    const tenantId = company?.id ?? ''
    const child = await addChildUnit(tenantId, 'Almacén')
    const otherRoot = await rootCopy(other?.id ?? '')

    await consume(COPIES_QUEUE, [companyMessage(tenantId, { name: 'Northwind Global' })])

    expect(await rootCopy(tenantId)).toMatchObject({ name: 'Northwind Global' })
    expect(await unitName(child)).toBe('Almacén')
    expect(await rootCopy(other?.id ?? '')).toEqual(otherRoot)
  })
})

describe('consumeCopies, the dead-letter queue', () => {
  it.fails('@id:companies-455-7 stores each message in core_dead_letters and acks it, without applying it', async () => {
    const ana = await personWithCompanies(1)
    const [company] = ana.companies
    const before = await memberCopy(company?.id ?? '', ana.userId)
    const person = await newPersonMessageFor(ana.userId, { name: 'Ana Ruiz' })
    const ofCompany = companyMessage(company?.id ?? '', { name: 'Northwind Global' })

    const { ids, result } = await consume(DEAD_LETTER_QUEUE, [person, ofCompany])

    expect(result.explicitAcks.sort()).toEqual([...ids].sort())
    const stored = (await deadLetters(ana.userId)).results
    expect(stored.map(({ body }) => JSON.parse(body))).toEqual([person])
    expect(
      (await deadLetters(company?.id ?? '')).results.map(({ body }) => JSON.parse(body)),
    ).toEqual([ofCompany])
    expect(await memberCopy(company?.id ?? '', ana.userId)).toEqual(before)
  })

  it.fails('@id:companies-455-7 no log carries the body of a message, when it fails or when it is stored', async () => {
    const ana = await personWithCompanies(1)
    const secretName = `Ana ${crypto.randomUUID()}`
    const message = await newPersonMessageFor(ana.userId, { name: secretName })
    const logs = captureLogs()

    try {
      const failed = await consume(COPIES_QUEUE, [{ ...message, shardId: 'shard-999' }])
      const stored = await consume(DEAD_LETTER_QUEUE, [message])

      expect(failed.result.retryMessages).toHaveLength(1)
      expect(stored.result.explicitAcks).toEqual(stored.ids)
      expect(logs.text()).not.toContain(secretName)
      expect(logs.text()).not.toContain(message.email)
    } finally {
      logs.restore()
    }
  })
})

async function addChildUnit(tenantId: string, name: string) {
  const root = await env.DB_SHARD_1.prepare(
    'SELECT id, path FROM core_units WHERE tenant_id = ? AND parent_id IS NULL',
  )
    .bind(tenantId)
    .first<{ id: string; path: string }>()
  const id = crypto.randomUUID()
  const at = '2026-12-19T00:00:00.000Z'
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_units (id, tenant_id, parent_id, name, kind, path, is_active, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, 'site', ?, 1, ?, ?, 'test')",
  )
    .bind(id, tenantId, root?.id, name, `${root?.path}${id}/`, at, at)
    .run()

  return id
}

const unitName = async (id: string) =>
  (
    await env.DB_SHARD_1.prepare('SELECT name FROM core_units WHERE id = ?')
      .bind(id)
      .first<{ name: string | null }>()
  )?.name
