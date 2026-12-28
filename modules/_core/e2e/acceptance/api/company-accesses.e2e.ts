import { expect, test } from '@playwright/test'
import { addNamedMember, expectProblem, isStaging, ownNorthwind } from './units/units.test-support'

// Ticket #413 (E5 and E12): the writes of a person's accesses, which isolation.e2e.ts of the API leaves out because
// they answer an outside branch with a 404 and not with the 403. A new one fails there until it is named.
const MISSING_PERSON = '01940000-0000-7000-8000-000000000999'
const ACCESS_WRITES = [
  { method: 'POST', path: (person: string) => `/people/${person}/accesses` },
  { method: 'PATCH', path: (person: string, unit: string) => `/people/${person}/accesses/${unit}` },
  {
    method: 'POST',
    path: (person: string, unit: string) => `/people/${person}/accesses/${unit}/remove`,
  },
  // Ticket #414 (E4): removing the person from the company. It names no unit.
  { method: 'POST', path: (person: string) => `/people/${person}/remove` },
]

test('@id:companies-413-12 an admin only of Sede Norte gets, for the accesses of someone of another branch, the 404 of someone who does not exist', async () => {
  test.skip(isStaging, 'the roles of other people are written into the local database')
  test.setTimeout(120_000)
  const { owner, company, tree } = await ownNorthwind()
  const { api: carla } = await addNamedMember(company, {
    roles: [
      { role: 'admin', unitId: tree.sedeSur },
      { role: 'member', unitId: tree.finanzas },
    ],
    name: 'Carla Sur',
  })
  const { id: carlaId } = (await (await carla.get('/api/me')).json()) as { id: string }
  const { api: admin } = await addNamedMember(company, {
    roles: [{ role: 'admin', unitId: tree.sedeNorte }],
    name: 'Yo Norte',
  })
  const rolesOfCarla = async () => {
    const response = await owner.get(`/api/t/${company.slug}/people/${carlaId}`)
    expect(response.status()).toBe(200)

    return ((await response.json()) as { roles: object[] }).roles
  }
  const before = await rolesOfCarla()
  expect(before).toHaveLength(2)

  for (const { method, path } of ACCESS_WRITES)
    for (const unitId of [company.id, tree.sedeSur, tree.almacenSur, tree.finanzas]) {
      const ask = async (person: string) => {
        const response = await admin.fetch(`/api/t/${company.slug}${path(person, unitId)}`, {
          method,
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          data: { unitId, roleKey: 'viewer' },
        })
        await expectProblem(response, { status: 404, code: 'companies.not_found' })

        return response.text()
      }
      const answer = await ask(carlaId)
      expect(answer, `${method} ${path(carlaId, unitId)}`).toBe(await ask(MISSING_PERSON))
      expect(answer).not.toContain('Carla Sur')
    }
  expect(await rolesOfCarla()).toEqual(before)
})
