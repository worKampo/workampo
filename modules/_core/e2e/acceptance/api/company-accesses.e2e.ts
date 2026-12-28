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

test('@id:companies-413-12 @id:companies-721-2 an admin only of Sede Norte gets, for the accesses of someone of another branch, the 404 of someone who does not exist', async () => {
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

  // Also inside their own branch: they do not see Carla (#721).
  for (const { method, path } of ACCESS_WRITES)
    for (const unitId of [company.id, tree.sedeSur, tree.finanzas, tree.sedeNorte]) {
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

// Ticket #692 (E4): the same for the accesses of an invitation.
const MISSING_INVITATION = '01940000-0000-7000-8000-000000000998'
const INVITATION_WRITES = [
  { method: 'POST', end: () => '' },
  { method: 'PATCH', end: (unit: string) => `/${unit}` },
  { method: 'POST', end: (unit: string) => `/${unit}/remove` },
]

test('@id:companies-692-4 an admin only of Sede Norte gets, for the accesses of an invitation to another branch, the 404 of one that does not exist', async () => {
  test.skip(isStaging, 'the roles of other people are written into the local database')
  test.setTimeout(120_000)
  const { owner, company, tree } = await ownNorthwind()
  const invitations = `/api/t/${company.slug}/invitations`
  const email = `carla.${crypto.randomUUID().slice(0, 8)}@northwind.example`
  const created = await owner.post(invitations, {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { items: [{ email, roleKey: 'member', unitId: tree.sedeSur }] },
  })
  expect(created.status()).toBe(201)
  const [invitation] = ((await created.json()) as { items: { id: string }[] }).items
  if (!invitation) throw new Error('the creation answered no invitation')
  const { api: admin } = await addNamedMember(company, {
    roles: [{ role: 'admin', unitId: tree.sedeNorte }],
    name: 'Yo Norte',
  })
  const read = async () => {
    const response = await owner.get(`${invitations}/${invitation.id}`)
    expect(response.status()).toBe(200)

    return response.json()
  }
  const before = await read()

  // Also inside their own branch: they do not see the invitation.
  for (const { method, end } of INVITATION_WRITES)
    for (const unitId of [company.id, tree.sedeSur, tree.finanzas, tree.sedeNorte]) {
      const ask = async (id: string) => {
        const response = await admin.fetch(`${invitations}/${id}/accesses${end(unitId)}`, {
          method,
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          data: { unitId, roleKey: 'viewer' },
        })
        await expectProblem(response, { status: 404, code: 'companies.not_found' })

        return response.text()
      }
      const answer = await ask(invitation.id)
      expect(answer, `${method} ${end(unitId)}`).toBe(await ask(MISSING_INVITATION))
      expect(answer).not.toContain(email)
    }
  expect(await read()).toEqual(before)
})
