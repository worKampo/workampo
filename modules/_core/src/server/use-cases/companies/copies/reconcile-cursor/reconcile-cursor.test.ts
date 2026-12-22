import { describe, expect, it } from 'vitest'
import {
  cappedBudget,
  dayPlan,
  nextWalk,
  type PageQuery,
  queryBudget,
  startOfDay,
  type Walk,
} from './reconcile-cursor'

// Ticket #455, E14 (ADR-0096): the daily reconcile walks each table of a shard from a start that moves
// with the day, wraps to the beginning at the end, and stops when it is back at its start or out of
// queries; the dead letters' replay takes at most its share of the run's queries.

const DAY = 24 * 60 * 60 * 1000
const ids = (count: number) =>
  Array.from({ length: count }, (_, i) => `id-${String(i).padStart(3, '0')}`)

// What a repo's page answers, over sorted ids: from the row at floor(start * count), or after a cursor
// and before a bound.
function pageOf(table: readonly string[], { query, limit }: { query: PageQuery; limit: number }) {
  const rows =
    'start' in query
      ? table.slice(Math.floor(query.start * table.length))
      : table.filter((id) => id > query.after && (query.before === undefined || id < query.before))

  return rows.slice(0, limit)
}

// One run over `table`: the ids it reads, in order, within `pages` pages.
function run(
  table: readonly string[],
  {
    start,
    pageSize = 3,
    pages = Number.POSITIVE_INFINITY,
  }: { start: number; pageSize?: number; pages?: number },
) {
  const read: string[] = []
  let walk: Walk | undefined = { query: { start } }
  for (let page = 0; walk && page < pages; page++) {
    const rows = pageOf(table, { query: walk.query, limit: pageSize })
    read.push(...rows)
    walk = nextWalk(walk, { ids: rows, pageSize })
  }

  return read
}

describe('nextWalk', () => {
  it('@id:companies-455-8 reads every row once, from the start to the end and then from the beginning', () => {
    const table = ids(10)

    expect(run(table, { start: 0.5 })).toEqual([...table.slice(5), ...table.slice(0, 5)])
  })

  it('@id:companies-455-8 a start at the beginning, a page that ends the table exactly, and an empty table', () => {
    expect(run(ids(9), { start: 0 })).toEqual(ids(9))
    expect(run(ids(6), { start: 0.5 })).toEqual([...ids(6).slice(3), ...ids(6).slice(0, 3)])
    expect(run([], { start: 0.3 })).toEqual([])
  })

  it('@id:companies-455-8 runs past the budget start at other rows on other days, so every row is reached', () => {
    const table = ids(40)
    const reached = new Set<string>()
    for (let day = 0; day < 15; day++)
      for (const id of run(table, { start: startOfDay(new Date(day * DAY)), pages: 2 }))
        reached.add(id)

    expect(run(table, { start: 0, pages: 2 })).toHaveLength(6)
    expect([...reached].sort()).toEqual(table)
  })
})

describe('startOfDay', () => {
  it('@id:companies-455-8 is a fraction of the table that stays within a day and moves the next day', () => {
    const today = new Date('2026-12-19T03:00:00.000Z')
    const later = new Date('2026-12-19T23:00:00.000Z')
    const tomorrow = new Date('2026-12-20T03:00:00.000Z')

    expect(startOfDay(today)).toBeGreaterThanOrEqual(0)
    expect(startOfDay(today)).toBeLessThan(1)
    expect(startOfDay(later)).toBe(startOfDay(today))
    expect(startOfDay(tomorrow)).not.toBe(startOfDay(today))
  })
})

describe('dayPlan', () => {
  it("@id:companies-455-8 visits the shards from the day's one and wraps, so each one leads on some day", () => {
    expect(dayPlan(['a', 'b', 'c'], 0).order).toEqual(['a', 'b', 'c'])
    expect(dayPlan(['a', 'b', 'c'], 0.5).order).toEqual(['b', 'c', 'a'])
    expect(dayPlan(['a', 'b', 'c'], 0.99).order).toEqual(['c', 'a', 'b'])
    expect(dayPlan([], 0.5).order).toEqual([])
  })

  it('@id:companies-455-8 with two shards and queries for one, every row of both is reached over the days', () => {
    const shards = { a: ids(40), b: ids(40).map((id) => `b-${id}`) }
    const reached = new Set<string>()
    for (let day = 0; day < 40; day++) {
      const { order, rowStart } = dayPlan(['a', 'b'] as const, startOfDay(new Date(day * DAY)))
      const [lead] = order
      if (lead) for (const id of run(shards[lead], { start: rowStart, pages: 2 })) reached.add(id)
    }

    expect([...reached].sort()).toEqual([...shards.a, ...shards.b].sort())
  })
})

describe('cappedBudget', () => {
  it('@id:companies-455-7 spends at most its cap, and never what the run no longer has', () => {
    const run = queryBudget(10)
    const replay = cappedBudget(run, 3)

    expect(replay.take(2)).toBe(true)
    expect(replay.take(2)).toBe(false)
    expect(replay.take(1)).toBe(true)
    expect(run.take(7)).toBe(true)
    expect(run.take(1)).toBe(false)

    const poor = queryBudget(1)
    expect(cappedBudget(poor, 3).take(2)).toBe(false)
  })
})
