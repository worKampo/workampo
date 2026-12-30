import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import type { HistoryFilters } from '#domain/companies/history/history-sources/history-sources'
import { historyRepo } from './history.d1.repo'
import type { HistoryPage } from './history-page.d1.repo'
import { supportHistoryRepo } from './support-history.d1.repo'

// Ticket #595: each filter reads the history by its own index, and never sorts the period to find a page of it.

const none: HistoryFilters = {
  from: '2026-12-01T00:00:00.000Z',
  to: null,
  areas: [],
  actions: [],
  actorIds: [],
  targetIds: [],
  unitIds: [],
}
const seen = { at: '2026-12-20T10:00:00.000Z', id: 'entry' }

// The database as it is, keeping each query with its values.
function recorder(binding: 'DB_SHARD_1' | 'DB_GLOBAL') {
  const queries: { query: string; values: unknown[] }[] = []
  const db = new Proxy(env[binding], {
    get(target, prop) {
      if (prop === 'prepare')
        return (query: string) => ({
          bind: (...values: unknown[]) => {
            queries.push({ query, values })
            return target.prepare(query).bind(...values)
          },
        })
      const value = Reflect.get(target, prop, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
  const plan = async (index: number) => {
    const { query, values } = queries[index] as (typeof queries)[number]
    const { results } = await env[binding]
      .prepare(`EXPLAIN QUERY PLAN ${query}`)
      .bind(...values)
      .all<{ detail: string }>()
    return results.map(({ detail }) => detail)
  }

  return { env: { ...env, [binding]: db } as typeof env, plan }
}

// The plan of the page of entries, the first query of the batch.
async function planOf(filters: Partial<HistoryFilters>, page: Partial<HistoryPage> = {}) {
  const { env: recorded, plan } = recorder('DB_SHARD_1')
  await (await historyRepo(recorded, 'shard-1')).read({
    tenantId: 'company',
    descending: true,
    after: null,
    limit: 51,
    ...page,
    filters: { ...none, ...filters },
  })
  return plan(0)
}

const EVENTS = 'idx_core_audit_events__tenant_id'
const byIndex = (index: string, columns: string) =>
  expect.stringContaining(`INDEX ${index} (${columns}`)
const ofPeriod = (columns: string) => `tenant_id=? AND ${columns}created_at>?`
const sorts = (plan: string[]) => plan.filter((detail) => /TEMP B-TREE/.test(detail))

const UNITS = 'idx_core_audit_event_units__tenant_id_unit_id_created_at'
const SUPPORT = 'idx_core_audit_event_support__tenant_id_created_at'

describe('the index each filter reads by', () => {
  it.each([
    { filter: 'no filter', filters: {}, index: `${EVENTS}_created_at`, columns: '' },
    {
      filter: '«Área»',
      filters: { areas: ['core.units'] },
      index: `${EVENTS}_created_at`,
      columns: '',
    },
    {
      filter: '«Sobre»',
      filters: { targetIds: ['ana'] },
      index: `${EVENTS}_target_id_created_at`,
      columns: 'target_id=? AND ',
    },
    {
      filter: '«Quién»',
      filters: { actorIds: ['ana'] },
      index: `${EVENTS}_actor_id_created_at`,
      columns: 'actor_id=? AND ',
    },
    {
      filter: '«Acción»',
      filters: { actions: ['core.units.moved'] },
      index: `${EVENTS}_action_created_at`,
      columns: 'action=? AND ',
    },
    { filter: '«Dónde»', filters: { unitIds: ['north'] }, index: UNITS, columns: 'unit_id=? AND ' },
  ])('$filter, already in order', async ({ filters, index, columns }) => {
    const plan = await planOf(filters)

    expect(plan).toContainEqual(byIndex(index, ofPeriod(columns)))
    expect(sorts(plan)).toEqual([])
  })

  it.each([
    {
      filter: '«Sobre»',
      filters: { targetIds: ['ana', 'leo'] },
      index: `${EVENTS}_target_id_created_at`,
      columns: 'target_id=? AND ',
    },
    {
      filter: '«Quién»',
      filters: { actorIds: ['ana', 'leo'] },
      index: `${EVENTS}_actor_id_created_at`,
      columns: 'actor_id=? AND ',
    },
    {
      filter: '«Acción»',
      filters: { actions: ['a.b.c', 'a.b.d'] },
      index: `${EVENTS}_action_created_at`,
      columns: 'action=? AND ',
    },
    {
      filter: '«Dónde»',
      filters: { unitIds: ['north', 'south'] },
      index: UNITS,
      columns: 'unit_id=? AND ',
    },
  ])('$filter with several values, each by the index', async ({ filters, index, columns }) => {
    expect(await planOf(filters)).toContainEqual(byIndex(index, ofPeriod(columns)))
  })

  it('with several filters, the narrowest leads and the unit is looked up by entry', async () => {
    const plan = await planOf({
      actorIds: ['ana', 'leo'],
      areas: ['core.members'],
      unitIds: ['north'],
    })

    expect(plan).toContainEqual(
      byIndex(`${EVENTS}_actor_id_created_at`, ofPeriod('actor_id=? AND ')),
    )
    expect(plan).toContainEqual(expect.stringMatching(/SEARCH u .*\(event_id=\?\)/))
  })

  it.each([
    { filter: '«Área»', filters: { areas: ['core.members'] } },
    { filter: '«Acción»', filters: { actions: ['core.units.moved'] } },
  ])('$filter in one place, by the index of the place', async ({ filters }) => {
    const plan = await planOf({ ...filters, unitIds: ['north'] })

    expect(plan).toContainEqual(byIndex(UNITS, ofPeriod('unit_id=? AND ')))
    expect(sorts(plan)).toEqual([])
  })

  it.each([
    { filter: '«Sobre»', filters: { targetIds: ['ana'], actorIds: ['leo'] }, by: 'target_id' },
    { filter: '«Quién»', filters: { actorIds: ['leo'], actions: ['a.b.c'] }, by: 'actor_id' },
  ])('$filter leads over a wider one', async ({ filters, by }) => {
    const plan = await planOf(filters)

    expect(plan).toContainEqual(byIndex(`${EVENTS}_${by}_created_at`, ofPeriod(`${by}=? AND `)))
    expect(sorts(plan)).toEqual([])
  })

  it.each([
    { order: 'newest first', descending: true, from: '(created_at,id)<(?,?)' },
    { order: 'oldest first', descending: false, from: '(created_at,id)>(?,?)' },
  ])(
    '$order, a page starts at its cursor and not at the start of the period',
    async ({ descending, from }) => {
      const plan = await planOf({ actorIds: ['ana'] }, { descending, after: seen })

      expect(plan.join('\n')).toContain(from)
      expect(sorts(plan)).toEqual([])
    },
  )
})

describe('what support did', () => {
  it('is read by date, without who did it nor why', async () => {
    const { env: recorded, plan } = recorder('DB_GLOBAL')
    const rows = await supportHistoryRepo(recorded).read({
      tenantId: 'company',
      descending: true,
      after: null,
      limit: 51,
      filters: none,
    })

    expect(rows).toEqual([])
    expect(await plan(0)).toEqual([byIndex(SUPPORT, ofPeriod(''))])
  })
})
