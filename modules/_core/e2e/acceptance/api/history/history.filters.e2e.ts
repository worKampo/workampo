import { expect, test } from '@playwright/test'
import { isStaging, ownNorthwind } from '../units/units.test-support'
import {
  idsOf,
  insertEntries,
  LOCAL_ONLY,
  minutesAgo,
  person,
  readHistory,
} from './history.test-support'

// Ticket #595: finding changes in the history of «Northwind Logistics»: its filters, alone and together, and going
// on with the cursor.

// Northwind with two admins of the whole company.
async function northwindWith(names: [string, string]) {
  const { owner, company, tree } = await ownNorthwind()
  const roles = [{ role: 'admin' as const, unitId: company.id }]
  const first = await person(company, { name: names[0], roles })
  const second = await person(company, { name: names[1], roles })
  const norte = { id: tree.sedeNorte, name: 'Sede Norte' }
  const almacenNorte = { id: tree.almacenNorte, name: 'Almacén Norte' }
  const sur = { id: tree.sedeSur, name: 'Sede Sur' }

  return { owner, company, tree, first, second, norte, almacenNorte, sur }
}

test('@id:companies-595-6 more than 50 changes about Aisha Bello come 50 at a time, with a cursor and no total', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, first: luis, second: aisha } = await northwindWith(['Luis', 'Aisha Bello'])
  const change = (target: string, minutes: number) => ({
    at: minutesAgo(minutes),
    actorId: luis.userId,
    action: 'core.members.access_changed',
    target: { type: 'member' as const, id: target },
  })
  const ids = await insertEntries(
    company,
    Array.from({ length: 53 }, (_, index) => change(aisha.userId, 10 + index)),
  )
  await insertEntries(company, [change(luis.userId, 5)])
  const { slug } = company
  const query = { 'f.targetId': aisha.userId }

  const page = await readHistory(luis.api, { slug, query })
  const next = await readHistory(luis.api, {
    slug,
    query: { ...query, cursor: page.nextCursor ?? '' },
  })

  expect(Object.keys(page).sort()).toEqual(['items', 'nextCursor'])
  expect(idsOf(page)).toEqual(ids.slice(0, 50))
  expect(idsOf(next)).toEqual(ids.slice(50))
  expect(next.nextCursor).toBeNull()
})

test('@id:companies-595-8 removing Pablo Ruiz, with accesses in Sede Norte and Sede Sur, comes when asking for either', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const world = await northwindWith(['Jonas', 'Pablo Ruiz'])
  const { owner, company, tree, first: jonas, second: pablo, norte, sur } = world
  const ids = await insertEntries(company, [
    {
      at: minutesAgo(5),
      actorId: jonas.userId,
      action: 'core.members.removed',
      target: { type: 'member', id: pablo.userId },
      direct: [norte, sur],
    },
  ])
  // Creating the units of the company touched the sites too.
  const find = async (unitId: string) => {
    const query = { 'f.unitId': unitId, 'f.area': 'core.members' }
    return idsOf(await readHistory(owner, { slug: company.slug, query }))
  }

  expect(await find(sur.id)).toEqual(ids)
  expect(await find(norte.id)).toEqual(ids)
  expect(await find(tree.finanzas)).toEqual([])
})

test('@id:companies-595-9 Lucía or Marc, in Equipo, in Sede Norte and inside it: only that, the most recent first', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const world = await northwindWith(['Lucía', 'Marc'])
  const { owner, company, first: lucia, second: marc, norte, almacenNorte, sur } = world
  const luis = await person(company, {
    name: 'Luis',
    roles: [{ role: 'admin', unitId: company.id }],
  })
  const change = (minutes: number, actorId: string) => ({
    at: minutesAgo(minutes),
    actorId,
    action: 'core.members.access_given',
    target: { type: 'member' as const, id: luis.userId },
    direct: [norte],
  })
  const ids = await insertEntries(company, [
    change(10, lucia.userId),
    { ...change(11, marc.userId), direct: [almacenNorte], above: [norte] },
    change(12, lucia.userId),
    { ...change(13, lucia.userId), direct: [sur] },
    { ...change(14, marc.userId), direct: [sur] },
    change(15, luis.userId),
    { ...change(16, marc.userId), action: 'core.units.renamed' },
  ])

  const page = await readHistory(owner, {
    slug: company.slug,
    query: {
      'f.actorId': `${lucia.userId},${marc.userId}`,
      'f.area': 'core.members',
      'f.unitId': norte.id,
    },
  })

  expect(idsOf(page)).toEqual(ids.slice(0, 3))
  expect(page.nextCursor).toBeNull()
})
