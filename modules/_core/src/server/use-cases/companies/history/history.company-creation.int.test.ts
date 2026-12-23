import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import {
  newSession,
  newSlug,
  post,
  shardRows,
  valid,
} from '../creation/create-company/create-company.test-support'
import type { Company } from '../units/units.test-support'
import { actionsOf, entriesOf, onlyEntry, unitNames, whileFailing } from './history.test-support'

// Ticket #75, E2 and E10: the history starts when the company is created, with two entries of one request, written
// once however many times that request arrives.

const FIRST = ['core.company.created', 'core.members.owner_assigned']

async function creation() {
  const { token, userId } = await newSession()
  const request = { key: crypto.randomUUID(), body: { ...valid, slug: newSlug() } }

  return { userId, slug: request.body.slug, send: () => post(token, request) }
}

async function created(response: Response) {
  expect(response.status).toBe(201)

  return response.json<Company>()
}

describe('the first entries of a company', () => {
  it.fails('@id:companies-75-6 the company created and its owner assigned, by whoever creates it', async () => {
    const { userId, send } = await creation()

    const company = await created(await send())

    const entries = await entriesOf(company.id)
    expect(actionsOf(entries)).toEqual(FIRST)
    expect(onlyEntry(entries, 'core.company.created')).toMatchObject({
      actor_id: userId,
      target_type: 'company',
      target_id: company.id,
      changes: [{ field: 'name', type: 'text', before: null, after: company.name }],
      consequences: [],
    })
    expect(onlyEntry(entries, 'core.members.owner_assigned')).toMatchObject({
      actor_id: userId,
      target_type: 'member',
      target_id: userId,
      changes: [{ field: 'owner', type: 'person', before: null, after: userId }],
      consequences: [{ userId, effect: 'gains', roleKey: 'owner' }],
    })
    for (const entry of entries)
      expect(unitNames(entry)).toEqual({ direct: [company.name], above: [] })
  })

  it.fails('@id:companies-75-7 both carry the id of the one request that wrote them', async () => {
    const [first, second] = await Promise.all([creation(), creation()])

    const ids = await Promise.all(
      [first, second].map(async ({ send }) => {
        const entries = await entriesOf((await created(await send())).id)
        expect(entries).toHaveLength(2)

        return [...new Set(entries.map((entry) => entry.request_id))]
      }),
    )

    // One id per company, and not the same one.
    expect(ids.map((own) => own.length)).toEqual([1, 1])
    expect(ids[0]).not.toEqual(ids[1])
    expect(ids.flat().every(Boolean)).toBe(true)
  })

  it.fails('@id:companies-75-8 the same request again adds nothing', async () => {
    const { send } = await creation()
    const company = await created(await send())
    const before = await entriesOf(company.id)
    expect(actionsOf(before)).toEqual(FIRST)

    expect((await created(await send())).id).toBe(company.id)

    expect(await entriesOf(company.id)).toEqual(before)
  })

  it.fails('@id:companies-75-8 the same request twice at once leaves two entries in all', async () => {
    const { send } = await creation()

    const [one, other] = await Promise.all([send(), send()])

    const company = await created(one)
    expect((await created(other)).id).toBe(company.id)
    expect(actionsOf(await entriesOf(company.id))).toEqual(FIRST)
  })

  it.fails('@id:companies-75-8 a creation that fails halfway leaves none, and its retry leaves the two', async () => {
    const { userId, slug, send } = await creation()

    await whileFailing(
      { write: 'INSERT ON core_audit_events', when: `NEW.actor_id = '${userId}'` },
      async () => {
        expect((await send()).status).toBeGreaterThanOrEqual(500)
      },
    )

    const half = await env.DB_GLOBAL.prepare('SELECT id FROM core_companies WHERE slug = ?')
      .bind(slug)
      .first<{ id: string }>()
    // The entries go in the batch of the root unit: without them, nothing of the company is in its shard.
    if (half) expect(await shardRows(half.id)).toEqual({ units: 0, assignments: 0, profiles: 0 })
    const company = await created(await send())
    expect(actionsOf(await entriesOf(company.id))).toEqual(FIRST)
  })
})
