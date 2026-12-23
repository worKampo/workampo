import { describe, expect, it } from 'vitest'
import { addMember, type Company } from '../../units/units.test-support'
import { supportPerson } from '../history.people.test-support'
import { northwind } from '../history.test-support'
import {
  daysAgo,
  historyPage,
  idsOf,
  insertEntries,
  insertEntry,
  insertSupportEntry,
  minutesAgo,
  type NewEntry,
  type Query,
} from './list-history.test-support'

// Ticket #595, E9 and E11: each filter, its values joined, and all of them at once.

const TEAM = 'core.members.access_given'
const NOTHING = { items: [], nextCursor: null }

// Northwind with two more admins, Lucía and Marc, and a reader of its history.
async function withAdmins() {
  const { company, tree, luis } = await northwind()
  const lucia = await addMember(company, { roles: [{ role: 'admin' }], name: 'Lucía' })
  const marc = await addMember(company, { roles: [{ role: 'admin' }], name: 'Marc' })
  const touched = {
    norte: { id: tree.sedeNorte.id, name: 'Sede Norte' },
    almacenNorte: { id: tree.almacenNorte.id, name: 'Almacén Norte' },
    sur: { id: tree.sedeSur.id, name: 'Sede Sur' },
  }
  const caller = { token: luis.token, slug: company.slug }
  const find = async (query: Query) => idsOf(await historyPage(caller, query))

  return { company, luis, lucia, marc, touched, caller, find }
}

const onCompany = (company: Company, entry: Omit<NewEntry, 'target'>) =>
  insertEntry(company, { ...entry, target: { type: 'company', id: company.id } })

describe('the filters of the history', () => {
  it('@id:companies-595-8 one entry on two sites comes when asking for either, once, with both', async () => {
    const { company, touched, caller, find } = await withAdmins()
    const jonas = await addMember(company, { roles: [{ role: 'admin' }], name: 'Jonas' })
    const pablo = await addMember(company, { roles: [], name: 'Pablo Ruiz' })
    const id = await insertEntry(company, {
      at: minutesAgo(5),
      actorId: jonas.userId,
      action: 'core.members.removed',
      target: { type: 'member', id: pablo.userId },
      direct: [touched.norte, touched.sur],
    })

    const { sur, norte, almacenNorte } = touched
    expect(await find({ 'f.unitId': sur.id })).toEqual([id])
    expect(await find({ 'f.unitId': norte.id })).toEqual([id])
    expect(await find({ 'f.unitId': `${norte.id},${sur.id}` })).toEqual([id])
    // It touched the sites, not what is inside them.
    expect(await find({ 'f.unitId': almacenNorte.id })).toEqual([])
    const [item] = (await historyPage(caller, { 'f.unitId': sur.id })).items
    expect(new Set(item?.units)).toEqual(
      new Set([norte, sur].map((unit) => ({ ...unit, isRoot: false }))),
    )
  })

  it('@id:companies-595-8 «Dónde» the root is the whole company, support included', async () => {
    const { company, luis, touched, caller, find } = await withAdmins()
    const target = { type: 'unit' as const, id: touched.sur.id }
    const actorId = luis.userId
    await insertEntry(company, { at: minutesAgo(5), actorId, target, direct: [touched.sur] })
    const { userId } = await supportPerson()
    const support = { actorId: userId, reason: 'Ticket 42', at: minutesAgo(4) }
    const supportId = await insertSupportEntry(company, support)

    const all = await historyPage(caller)

    expect(all.items).toHaveLength(4)
    expect(idsOf(all)).toContain(supportId)
    expect(await historyPage(caller, { 'f.unitId': company.id })).toEqual(all)
    expect(await find({ 'f.unitId': touched.sur.id })).not.toContain(supportId)
  })

  it('@id:companies-595-9 who, area and where at once: only Equipo, of those two, in Sede Norte and inside it', async () => {
    const { company, luis, lucia, marc, touched, find } = await withAdmins()
    const { norte, almacenNorte, sur } = touched
    const change = (minutes: number, entry: Pick<NewEntry, 'actorId' | 'direct' | 'above'>) => ({
      at: minutesAgo(minutes),
      action: TEAM,
      target: { type: 'member' as const, id: luis.userId },
      ...entry,
    })
    const inside = { direct: [almacenNorte], above: [norte] }
    const ids = await insertEntries(company, [
      change(10, { actorId: lucia.userId, direct: [norte] }),
      change(11, { actorId: marc.userId, ...inside }),
      change(12, { actorId: lucia.userId, ...inside }),
      change(13, { actorId: marc.userId, direct: [norte] }),
      // One filter each does not hold: another site, another person, another area, before the last 30 days.
      change(14, { actorId: lucia.userId, direct: [sur] }),
      change(15, { actorId: marc.userId, direct: [sur] }),
      change(16, { actorId: luis.userId, direct: [norte] }),
      { ...change(17, { actorId: lucia.userId, direct: [norte] }), action: 'core.units.renamed' },
      { ...change(18, { actorId: marc.userId, direct: [norte] }), at: daysAgo(31) },
    ])
    const query = {
      'f.actorId': `${lucia.userId},${marc.userId}`,
      'f.area': 'core.members',
      'f.unitId': norte.id,
    }

    expect(await find(query)).toEqual(ids.slice(0, 4))
    expect(await find({ ...query, sort: 'createdAt' })).toEqual(ids.slice(0, 4).reverse())
    expect(await find({ ...query, 'f.unitId': almacenNorte.id })).toEqual(ids.slice(1, 3))
    expect(await find({ ...query, 'f.action': `${TEAM},core.units.renamed` })).toEqual(
      ids.slice(0, 4),
    )
    expect(await find({ ...query, 'f.action': 'core.units.renamed' })).toEqual([])
    expect(await find({ ...query, 'f.targetId': luis.userId })).toEqual(ids.slice(0, 4))
    expect(await find({ ...query, 'f.targetId': lucia.userId })).toEqual([])
  })

  it('@id:companies-595-9 an area is its two whole segments, and several values of a filter add up', async () => {
    const { company, luis, find } = await withAdmins()
    const write = (action: string, minutes: number) =>
      onCompany(company, { at: minutesAgo(minutes), actorId: luis.userId, action })
    const renamed = await write('core.units.renamed', 5)
    const moved = await write('core.units.moved', 6)
    await write('core.unitsx.renamed', 7)

    expect(await find({ 'f.area': 'core.units' })).toEqual([renamed, moved])
    expect(await find({ 'f.area': 'core.units,core.company' })).toHaveLength(3)
    expect(await find({ 'f.action': 'core.units.renamed,core.units.moved' })).toEqual([
      renamed,
      moved,
    ])
  })

  it('@id:companies-595-9 the period takes its first instant and leaves out its last', async () => {
    const { company, luis, find } = await withAdmins()
    const actorId = luis.userId
    const [start, end] = ['2026-10-01T10:00:00.000Z', '2026-10-01T11:00:00.000Z']
    const first = await onCompany(company, { at: start, actorId })
    const last = await onCompany(company, { at: '2026-10-01T10:59:59.999Z', actorId })
    await onCompany(company, { at: end, actorId })
    await onCompany(company, { at: '2026-10-01T09:59:59.999Z', actorId })

    expect(await find({ 'f.from': start, 'f.to': end })).toEqual([last, first])
    // The same instants, written without milliseconds.
    expect(
      await find({ 'f.from': start.replace('.000', ''), 'f.to': end.replace('.000', '') }),
    ).toEqual([last, first])
  })

  it('@id:companies-595-9 without a start, the period is the 30 days before its end', async () => {
    const { company, luis, find } = await withAdmins()
    const actorId = luis.userId
    const recent = await onCompany(company, { at: daysAgo(29), actorId })
    const older = await onCompany(company, { at: daysAgo(45), actorId })
    const oldest = await onCompany(company, { at: daysAgo(71), actorId })
    const query = { 'f.actorId': actorId }

    expect(await find(query)).toEqual([recent])
    expect(await find({ ...query, 'f.to': daysAgo(40) })).toEqual([older])
    expect(await find({ ...query, 'f.from': daysAgo(80) })).toEqual([recent, older, oldest])
  })

  it('@id:companies-595-9 100 values of a filter still find theirs, in each filter and in all at once', async () => {
    const { company, luis, touched, find } = await withAdmins()
    const entry = { at: minutesAgo(5), actorId: luis.userId, action: TEAM }
    const id = await insertEntry(company, {
      ...entry,
      target: { type: 'member', id: luis.userId },
      direct: [touched.norte],
    })
    const values = {
      area: 'core.members',
      action: TEAM,
      actorId: luis.userId,
      targetId: luis.userId,
      unitId: touched.norte.id,
    }
    const others = Array.from({ length: 99 }, (_, index) => `core.other${index}`)
    const many = Object.entries(values).map(([group, value]) => [
      `f.${group}`,
      [...others, value].join(','),
    ])

    for (const [group, value] of many)
      expect(await find({ [group as string]: value as string, 'f.targetId': luis.userId })).toEqual(
        [id],
      )
    expect(await find(Object.fromEntries(many))).toEqual([id])
  })

  it('@id:companies-595-9 a value nobody knows is an empty page, not an error', async () => {
    const { caller } = await withAdmins()
    expect((await historyPage(caller)).items).toHaveLength(2)

    for (const group of ['area', 'action', 'actorId', 'targetId', 'unitId'])
      for (const value of [crypto.randomUUID(), 'core.nope', "' OR 1=1 --", '%', '倉庫 🚚'])
        expect(await historyPage(caller, { [`f.${group}`]: value }), group).toEqual(NOTHING)
  })
})
