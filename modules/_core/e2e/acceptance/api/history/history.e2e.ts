import { expect, test } from '@playwright/test'
import { expectProblem, isStaging, ownNorthwind } from '../units/units.test-support'
import { unitsApi } from '../units/units.units-api.test-support'
import {
  askHistory,
  idsOf,
  insertEntries,
  insertSupportEntry,
  LOCAL_ONLY,
  leaveAndDeleteAccount,
  minutesAgo,
  person,
  readHistory,
} from './history.test-support'

// Ticket #595: who reads the history of «Northwind Logistics», and who each entry says it was. The company, its units
// and their changes are made through the API by the owner.

const FORBIDDEN = { status: 403, code: 'companies.forbidden' }

test('@id:companies-595-1 an admin only of Sede Norte gets 403, as a member does, and an admin of the company gets the changes of every site', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const sites = [tree.almacenNorte, tree.almacenSur, tree.finanzas]
  for (const [index, unit] of sites.entries())
    expect((await unitsApi(owner, slug).update(unit, { name: `Otra ${index}` })).status()).toBe(200)
  const ofSede = await person(company, {
    name: 'Bea',
    roles: [{ role: 'admin', unitId: tree.sedeNorte }],
  })
  const member = await person(company, {
    name: 'Dani',
    roles: [{ role: 'member', unitId: company.id }],
  })
  const admin = await person(company, {
    name: 'Luis',
    roles: [{ role: 'admin', unitId: company.id }],
  })

  await expectProblem(await askHistory(ofSede.api, { slug }), FORBIDDEN)
  await expectProblem(await askHistory(member.api, { slug }), FORBIDDEN)
  const query = { 'f.action': 'core.units.renamed' }
  const { items } = await readHistory(admin.api, { slug, query })

  expect(new Set(items.map((item) => item.target.id))).toEqual(new Set(sites))
})

test('@id:companies-595-2 no request changes or deletes an entry of the history', async () => {
  const { owner, company } = await ownNorthwind()
  const { slug } = company
  const before = await readHistory(owner, { slug })
  const [entry] = idsOf(before)
  expect(entry).toBeDefined()

  for (const path of ['', `/${entry}`])
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await owner.fetch(`/api/t/${slug}/history${path}`, { method, data: {} })
      expect(response.status(), `${method} ${path}`).toBe(404)
    }

  expect(await readHistory(owner, { slug })).toEqual(before)
})

test('@id:companies-595-3 the entry of someone removed whose account is gone brings neither their name nor their email', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind()
  const { slug } = company
  const lucia = await person(company, {
    name: 'Lucía',
    roles: [{ role: 'admin', unitId: company.id }],
  })
  const pablo = await person(company, {
    name: 'Pablo Ruiz',
    roles: [{ role: 'member', unitId: tree.sedeNorte }],
  })
  const [removed] = await insertEntries(company, [
    {
      at: minutesAgo(5),
      actorId: lucia.userId,
      action: 'core.members.removed',
      target: { type: 'member', id: pablo.userId },
      direct: [{ id: tree.sedeNorte, name: 'Sede Norte' }],
    },
  ])
  await leaveAndDeleteAccount(pablo)

  const response = await askHistory(lucia.api, { slug })

  expect(response.status()).toBe(200)
  const body = await response.text()
  for (const value of [pablo.name, pablo.email]) expect(body).not.toContain(value)
  const { items } = JSON.parse(body) as Awaited<ReturnType<typeof readHistory>>
  expect(items.find((item) => item.id === removed)).toMatchObject({
    actor: { type: 'person', userId: lucia.userId, name: 'Lucía', state: 'member' },
    target: { type: 'member', userId: pablo.userId, name: null, state: 'deleted' },
  })
})

test('@id:companies-595-5 what support did comes as support, without the person or the reason', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company } = await ownNorthwind()
  const { slug } = company
  const admin = await person(company, {
    name: 'Luis',
    roles: [{ role: 'admin', unitId: company.id }],
  })
  const actorId = crypto.randomUUID()
  const reason = 'Ticket de soporte 42'
  const id = await insertSupportEntry(company, { actorId, reason, at: minutesAgo(5) })

  const response = await askHistory(admin.api, { slug })

  expect(response.status()).toBe(200)
  const body = await response.text()
  for (const value of [actorId, reason]) expect(body).not.toContain(value)
  const { items } = JSON.parse(body) as Awaited<ReturnType<typeof readHistory>>
  expect(items.find((item) => item.id === id)?.actor).toEqual({ type: 'support' })
  const bySupport = await readHistory(admin.api, { slug, query: { 'f.actorId': 'support' } })
  expect(idsOf(bySupport)).toEqual([id])
  const byPerson = await readHistory(admin.api, { slug, query: { 'f.actorId': actorId } })
  expect(byPerson).toEqual({ items: [], nextCursor: null })
})
