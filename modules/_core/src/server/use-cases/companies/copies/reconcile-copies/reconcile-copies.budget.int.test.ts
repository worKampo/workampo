import { env } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import {
  consume,
  DEAD_LETTER_QUEUE,
  newPersonMessageFor,
  reconcileCopies,
  T2,
} from '../_shared/copies.test-support'
import { deadLetters, memberCopy, personWithCompanies } from '../_shared/copy-rows.test-support'

// Ticket #455, E13 and E14 (ADR-0096): the daily reconcile within its queries. Each run walks a shard
// from a start that moves with the day and wraps to the beginning, and the dead letters' replay takes at
// most a quarter of the run's queries, so letters never leave the shards without any; letters for a shard
// that does not exist, which can never be applied, cost none.

const setUser = (userId: string, fields: { name: string; updatedAt: string }) =>
  env.DB_GLOBAL.prepare('UPDATE core_users SET name = ?, email = ?, updated_at = ? WHERE id = ?')
    .bind(fields.name, newEmail(), fields.updatedAt, userId)
    .run()

describe('reconcileCopies, where each run starts', () => {
  it('@id:companies-455-8 a run that starts near the end wraps to the beginning and reaches every copy behind', async () => {
    const people = [await personWithCompanies(1), await personWithCompanies(1)]
    for (const person of people) await setUser(person.userId, { name: 'Ana Ruiz', updatedAt: T2 })

    await reconcileCopies(env, { start: 0.999 })

    for (const person of people)
      expect(await memberCopy(person.companies[0]?.id ?? '', person.userId)).toMatchObject({
        name: 'Ana Ruiz',
        copied_at: T2,
      })
  })
})

describe('reconcileCopies, the share of the dead letters', () => {
  it('@id:companies-455-7 the letters take at most a quarter of the queries, and the shards get the rest', async () => {
    const ana = await personWithCompanies(1)
    const bea = await personWithCompanies(1)
    await consume(DEAD_LETTER_QUEUE, [
      await newPersonMessageFor(bea.userId, { name: 'Bea Gil', changedAt: T2 }),
    ])
    await setUser(ana.userId, { name: 'Ana Ruiz', updatedAt: T2 })

    // 12 queries: the shard list, a page of letters (its quarter, 3, has no room for their shard's
    // writes), and the shard's lookup, a page of roots and a page of members, from the first row.
    await reconcileCopies(env, { queries: 12, start: 0 })

    expect(await memberCopy(ana.companies[0]?.id ?? '', ana.userId)).toMatchObject({
      name: 'Ana Ruiz',
      copied_at: T2,
    })
    expect((await deadLetters(bea.userId)).results).toHaveLength(1)
  })

  it('@id:companies-455-7 a day that finished two removals still replays the letters, and reaches the shards', async () => {
    const ana = await personWithCompanies(1)
    const bea = await personWithCompanies(1)
    await consume(DEAD_LETTER_QUEUE, [
      await newPersonMessageFor(bea.userId, { name: 'Bea Gil', changedAt: T2 }),
    ])
    await setUser(ana.userId, { name: 'Ana Ruiz', updatedAt: T2 })

    await reconcileCopies(env, { spent: 11, start: 0 })

    expect((await deadLetters(bea.userId)).results).toEqual([])
    expect(await memberCopy(ana.companies[0]?.id ?? '', ana.userId)).toMatchObject({
      name: 'Ana Ruiz',
      copied_at: T2,
    })
  })

  it('@id:companies-455-7 letters for a shard that does not exist cost no query and are kept', async () => {
    const ana = await personWithCompanies(1)
    const bea = await personWithCompanies(1)
    const unknown = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        newPersonMessageFor(ana.userId, { shardId: `shard-9${String(i).padStart(2, '0')}` }),
      ),
    )
    await consume(DEAD_LETTER_QUEUE, [
      ...unknown,
      await newPersonMessageFor(bea.userId, { name: 'Bea Gil', changedAt: T2 }),
    ])

    // 20 queries: the letters' quarter, 5, holds a page of letters and the writes of one shard.
    await reconcileCopies(env, { queries: 20 })

    expect(await memberCopy(bea.companies[0]?.id ?? '', bea.userId)).toMatchObject({
      name: 'Bea Gil',
      copied_at: T2,
    })
    expect((await deadLetters(ana.userId)).results).toHaveLength(12)
    expect((await deadLetters(bea.userId)).results).toEqual([])
  })
})
