import { type APIRequestContext, expect, test } from '@playwright/test'
import { askPerson, LOCAL_ONLY, person } from './history/history.test-support'
import { isStaging, ownCompany, ownNorthwind } from './units/units.test-support'

// Ticket #410: what the API answers to an administrator of only Sede Norte who asks for the people of the company.

type Members = {
  items: {
    userId: string
    access: { roleKey: string; unit: { name: string } } | null
    accesses: number
  }[]
  total: number
  counts: { role: Record<string, number> }
}

async function membersOf(
  api: APIRequestContext,
  { slug, query = {} }: { slug: string; query?: Record<string, string> },
) {
  const response = await api.get(`/api/t/${slug}/members`, { params: query })
  expect(response.status()).toBe(200)

  return (await response.json()) as Members
}

// Bea, administrator of only Sede Norte; Eva, Miembro in it and Administradora in Finanzas; Carla, only in Sede Sur.
async function withBranch() {
  const { company, tree } = await ownNorthwind()
  const bea = await person(company, {
    name: 'Bea',
    roles: [{ role: 'admin', unitId: tree.sedeNorte }],
  })
  const eva = await person(company, {
    name: 'Eva',
    roles: [
      { role: 'member', unitId: tree.sedeNorte },
      { role: 'admin', unitId: tree.finanzas },
    ],
  })
  const carla = await person(company, {
    name: 'Carla Sur',
    roles: [{ role: 'admin', unitId: tree.sedeSur }],
  })

  return { slug: company.slug, tree, bea, eva, carla }
}

test("@id:companies-410-6 someone outside the branch is not in the list, and their record is the same 404 as nobody's", async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { slug, bea, eva, carla } = await withBranch()

  const { items, total, counts } = await membersOf(bea.api, { slug })

  expect(items.map(({ userId }) => userId)).toEqual([bea.userId, eva.userId])
  expect(total).toBe(2)
  // Bea and Eva by their strongest role in the branch: neither Carla nor the owner of the company adds to a figure.
  expect(counts.role).toMatchObject({ admin: 1, member: 1 })
  expect(Object.values(counts.role).reduce((sum, count) => sum + count, 0)).toBe(2)
  expect(await membersOf(bea.api, { slug, query: { q: 'Carla' } })).toMatchObject({
    items: [],
    total: 0,
  })
  expect((await askPerson(bea.api, { slug, userId: eva.userId })).status()).toBe(200)
  const outside = await askPerson(bea.api, { slug, userId: carla.userId })
  const nobody = await askPerson(bea.api, { slug, userId: crypto.randomUUID() })
  expect(outside.status()).toBe(404)
  expect(nobody.status()).toBe(404)
  expect(await outside.text()).toBe(await nobody.text())
})

test('@id:companies-410-13 neither the role nor «+N» of a person tells of their access outside the branch', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { slug, bea, eva } = await withBranch()

  const { items } = await membersOf(bea.api, { slug })
  const admins = await membersOf(bea.api, { slug, query: { 'f.role': 'admin' } })

  expect(items.find(({ userId }) => userId === eva.userId)).toMatchObject({
    access: { roleKey: 'member', unit: { name: 'Sede Norte' } },
    accesses: 1,
  })
  expect(admins.items.map(({ userId }) => userId)).toEqual([bea.userId])
  const record = await askPerson(bea.api, { slug, userId: eva.userId })
  expect(record.status()).toBe(200)
  expect(await record.text()).not.toContain('Finanzas')
})

test('@id:companies-410-14 filtering by a unit outside the branch, of another company or unknown gives the same empty list', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { slug, tree, bea } = await withBranch()
  const { company: other } = await ownCompany('Contoso')

  const answers = []
  for (const unit of [crypto.randomUUID(), tree.finanzas, other.id])
    answers.push(await membersOf(bea.api, { slug, query: { 'f.unit': unit } }))

  expect(answers[0]).toMatchObject({ items: [], total: 0 })
  for (const answer of answers.slice(1)) expect(answer).toEqual(answers[0])
})
