import { describe, expect, it } from 'vitest'
import { addMember, type Company } from '../../units/units.test-support'
import { northwind } from '../history.test-support'
import {
  daysAgo,
  historyPage,
  idsByPage,
  idsOf,
  insertEntries,
  insertEntry,
  minutesAgo,
  type NewEntry,
} from './list-history.test-support'

// Ticket #595, E6: by date and id, 50 at a time, with an opaque cursor and no total.

// Aisha Bello, and `count` changes about her made by Luis, one a minute, the newest first.
async function changesOnAisha(count: number) {
  const { company, luis } = await northwind()
  const aisha = await addMember(company, { roles: [{ role: 'member' }], name: 'Aisha Bello' })
  const about = (at: string) => aboutPerson({ at, actorId: luis.userId, userId: aisha.userId })
  const ids = await insertEntries(
    company,
    Array.from({ length: count }, (_, index) => about(minutesAgo(10 + index))),
  )
  // About someone else, in the middle: never in her list.
  await insertEntry(
    company,
    aboutPerson({ at: minutesAgo(12.5), actorId: aisha.userId, userId: luis.userId }),
  )
  const caller = { token: luis.token, slug: company.slug }

  return { company, about, ids, caller, query: { 'f.targetId': aisha.userId } }
}

const aboutPerson = (entry: { at: string; actorId: string; userId: string }) => ({
  at: entry.at,
  actorId: entry.actorId,
  action: 'core.members.access_changed',
  target: { type: 'member' as const, id: entry.userId },
})

// Seven entries, five of them at one instant, with ids whose order is known.
async function sameInstant(
  company: Company,
  { actorId, direct = [] }: Pick<NewEntry, 'actorId' | 'direct'>,
) {
  const at = minutesAgo(20)
  const entries = [
    { id: `f-${crypto.randomUUID()}`, at: minutesAgo(21) },
    ...Array.from({ length: 5 }, (_, index) => ({ id: `${index}-${crypto.randomUUID()}`, at })),
    { id: `0-${crypto.randomUUID()}`, at: minutesAgo(19) },
  ]
  const target = { type: 'company' as const, id: company.id }

  return insertEntries(
    company,
    entries.map((entry) => ({ ...entry, actorId, target, direct })),
  )
}

describe('the pages of the history', () => {
  it('@id:companies-595-6 the 50 most recent about Aisha Bello, then the rest, and never a total', async () => {
    const { ids, caller, query } = await changesOnAisha(53)

    const first = await historyPage(caller, query)

    expect(Object.keys(first).sort()).toEqual(['items', 'nextCursor'])
    expect(idsOf(first)).toEqual(ids.slice(0, 50))
    expect(first.nextCursor).toEqual(expect.any(String))
    const second = await historyPage(caller, { ...query, cursor: first.nextCursor ?? '' })
    expect(Object.keys(second).sort()).toEqual(['items', 'nextCursor'])
    expect(idsOf(second)).toEqual(ids.slice(50))
    expect(second.nextCursor).toBeNull()
  })

  it('@id:companies-595-6 a page that takes the last entries has no cursor', async () => {
    const { ids, caller, query } = await changesOnAisha(4)

    expect(await idsByPage(caller, { ...query, pageSize: '2' })).toEqual([
      ids.slice(0, 2),
      ids.slice(2),
    ])
    const whole = await historyPage(caller, { ...query, pageSize: '4' })
    expect(idsOf(whole)).toEqual(ids)
    expect(whole.nextCursor).toBeNull()
  })

  it('@id:companies-595-6 a page brings 100 at most, whatever it asks for', async () => {
    const { ids, caller, query } = await changesOnAisha(103)

    for (const pageSize of ['100', '101', '100000']) {
      const page = await historyPage(caller, { ...query, pageSize })
      expect(idsOf(page)).toEqual(ids.slice(0, 100))
      expect(page.nextCursor).toEqual(expect.any(String))
    }
  })

  it('@id:companies-595-6 a change made between two pages neither repeats nor skips an entry', async () => {
    const { company, about, ids, caller, query } = await changesOnAisha(5)
    const first = await historyPage(caller, { ...query, pageSize: '2' })

    const newest = await insertEntry(company, about(minutesAgo(1)))

    const cursor = first.nextCursor ?? ''
    expect(idsOf(await historyPage(caller, { ...query, pageSize: '3', cursor }))).toEqual(
      ids.slice(2),
    )
    expect(idsOf(await historyPage(caller, query))).toEqual([newest, ...ids])
  })

  it('@id:companies-595-6 the next pages keep the period of the first, which moves with the clock', async () => {
    const { company, about, ids, caller, query } = await changesOnAisha(2)
    const old = await insertEntry(company, about(daysAgo(45)))
    const first = await historyPage(caller, { ...query, pageSize: '1', 'f.from': daysAgo(60) })

    const cursor = first.nextCursor ?? ''
    expect(idsOf(await historyPage(caller, { ...query, cursor }))).toEqual([ids[1], old])
    expect(idsOf(await historyPage(caller, query))).toEqual(ids)
  })

  it('@id:companies-595-7 the oldest first brings the same entries the other way round', async () => {
    const { ids, caller, query } = await changesOnAisha(5)

    const byDefault = await historyPage(caller, query)
    const newest = await historyPage(caller, { ...query, sort: '-createdAt' })
    const oldest = await historyPage(caller, { ...query, sort: 'createdAt' })

    expect(idsOf(byDefault)).toEqual(ids)
    expect(newest).toEqual(byDefault)
    expect(oldest.items).toEqual([...byDefault.items].reverse())
  })

  it('@id:companies-595-7 entries of one instant go by id, and no page boundary loses or repeats one', async () => {
    const { company, luis } = await northwind()
    const ids = await sameInstant(company, { actorId: luis.userId })
    const caller = { token: luis.token, slug: company.slug }

    for (const pageSize of ['1', '2', '3', '4']) {
      const query = { pageSize, 'f.actorId': luis.userId }
      const oldest = await idsByPage(caller, { ...query, sort: 'createdAt' })
      const newest = await idsByPage(caller, query)

      expect(oldest.flat(), `oldest first, by ${pageSize}`).toEqual(ids)
      expect(newest.flat(), `newest first, by ${pageSize}`).toEqual([...ids].reverse())
      expect(newest).toHaveLength(Math.ceil(ids.length / Number(pageSize)))
    }
  })

  it('@id:companies-595-7 one place or several give the same pages, and an entry on both comes once', async () => {
    const { company, luis, tree } = await northwind()
    const norte = { id: tree.sedeNorte.id, name: 'Sede Norte' }
    const sur = { id: tree.sedeSur.id, name: 'Sede Sur' }
    const ids = await sameInstant(company, { actorId: luis.userId, direct: [norte, sur] })
    const caller = { token: luis.token, slug: company.slug }

    for (const unitId of [norte.id, `${norte.id},${sur.id}`]) {
      const query = { pageSize: '2', 'f.unitId': unitId, 'f.area': 'core.units' }
      const oldest = await idsByPage(caller, { ...query, sort: 'createdAt' })
      const newest = await idsByPage(caller, query)

      expect(oldest.flat()).toEqual(expect.arrayContaining(ids))
      expect(oldest.flat().filter((id) => ids.includes(id))).toEqual(ids)
      expect(newest.flat()).toEqual([...oldest.flat()].reverse())
    }
  })
})
