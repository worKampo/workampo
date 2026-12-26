import { exports } from 'cloudflare:workers'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import {
  addMember,
  ownCompany,
  seedNorthwind,
  type UnitAccess,
  unitsApi,
} from '../units.test-support'

// Ticket #73: GET /api/t/:slug/units/:id/access, the «Accesos» tab: who has an access only here, and who reaches
// the unit from a unit above and through which. Served only to whoever manages inside the unit.

const SEDE_NORTE_PEOPLE = ['Bea', 'Carlos', 'Diana', 'Elena', 'Fermín', 'Gloria', 'Hugo']

async function northwindWithPeople() {
  const { owner, company } = await ownCompany()
  const tree = await seedNorthwind(company)
  const bea = await addMember(company, {
    roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    name: 'Bea',
  })
  for (const name of SEDE_NORTE_PEOPLE.slice(1))
    await addMember(company, { roles: [{ role: 'member', unitId: tree.sedeNorte.id }], name: name })
  await addMember(company, {
    roles: [{ role: 'member', unitId: tree.almacenNorte.id }],
    name: 'Dani',
  })
  await addMember(company, { roles: [{ role: 'member', unitId: tree.sedeSur.id }], name: 'Carla' })

  return { owner, company, tree, bea }
}

describe('GET /api/t/:slug/units/:id/access', () => {
  it('@id:companies-73-22 lists everyone with an access only in Sede Norte, each with their card data', async () => {
    const { owner, company, tree, bea } = await northwindWithPeople()

    const response = await unitsApi(owner.token, company.slug).access(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    const access = await response.json<UnitAccess>()
    expect(access.here.map((person) => person.name).sort()).toEqual([...SEDE_NORTE_PEOPLE].sort())
    expect(access.here.find((person) => person.name === 'Bea')).toMatchObject({
      memberId: bea.memberId,
      role: 'admin',
    })
    for (const person of access.here) {
      expect(person).toHaveProperty('email')
      expect(person).toHaveProperty('code')
      expect(person).toHaveProperty('avatarKey')
    }
  })

  it('@id:companies-73-22 below, who reaches the unit from a unit above, and through which', async () => {
    const { owner, company, tree } = await northwindWithPeople()

    const access = await (
      await unitsApi(owner.token, company.slug).access(tree.almacenNorte.id)
    ).json<UnitAccess>()

    expect(access.here.map((person) => person.name)).toEqual(['Dani'])
    const bea = access.above.find((row) => row.person.name === 'Bea')
    expect(bea?.via).toEqual({ id: tree.sedeNorte.id, name: 'Sede Norte' })
    const ana = access.above.find((row) => row.person.name === 'Ana')
    expect(ana?.via).toEqual({ id: company.id, name: 'Northwind Logistics' })
  })

  it('@id:companies-410-10 each person carries their account, which opens their record in Equipo', async () => {
    const { owner, company, tree, bea } = await northwindWithPeople()
    const api = unitsApi(owner.token, company.slug)

    const { here } = await (await api.access(tree.sedeNorte.id)).json<UnitAccess>()
    const { above } = await (await api.access(tree.almacenNorte.id)).json<UnitAccess>()

    const reaching = (name: string) => above.find(({ person }) => person.name === name)?.person
    expect(here.find(({ name }) => name === 'Bea')).toMatchObject({ userId: bea.userId })
    expect(reaching('Bea')).toMatchObject({ userId: bea.userId })
    expect(reaching('Ana')).toMatchObject({ userId: owner.userId })
  })

  it('@id:companies-410-10 says who of those above has no record for an admin of the branch', async () => {
    const { company, tree } = await northwindWithPeople()
    const reader = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const add = (name: string, unitIds: string[]) =>
      addMember(company, {
        roles: [{ role: 'admin' }, ...unitIds.map((unitId) => ({ role: 'member', unitId }))],
        name,
      })
    const people = [
      await add('Only above', []),
      await add('Also here', [tree.almacenNorte.id]),
      await add('Also beside', [tree.oficinaNorte.id]),
      await add('Also outside', [tree.sedeSur.id]),
    ]
    const api = unitsApi(reader.token, company.slug)

    const { above } = await (await api.access(tree.almacenNorte.id)).json<UnitAccess>()

    const isSeen = (userId: string) => above.find(({ person }) => person.userId === userId)?.isSeen
    expect(people.map(({ userId }) => isSeen(userId))).toEqual([false, true, true, false])
    // The same people whose record answers.
    const records = await Promise.all(
      people.map(({ userId }) =>
        exports.default
          .fetch(`${ORIGIN}/api/t/${company.slug}/people/${userId}`, {
            headers: { 'CF-Connecting-IP': newIp(), Cookie: `__Host-session=${reader.token}` },
          })
          .then(({ ok }) => ok),
      ),
    )
    expect(records).toEqual([false, true, true, false])
  })

  it('@id:companies-73-22 nobody below the unit or beside it shows', async () => {
    const { owner, company, tree } = await northwindWithPeople()

    const access = await (
      await unitsApi(owner.token, company.slug).access(tree.sedeNorte.id)
    ).json<UnitAccess>()

    const everyone = [
      ...access.here.map((person) => person.name),
      ...access.above.map((row) => row.person.name),
    ]
    expect(everyone).not.toContain('Dani')
    expect(everyone).not.toContain('Carla')
  })

  for (const role of ['member', 'viewer']) {
    it(`@id:companies-73-17 a ${role} gets 403, wherever their access is`, async () => {
      const { company, tree } = await northwindWithPeople()
      const reader = await addMember(company, {
        roles: [{ role }, { role, unitId: tree.sedeNorte.id }],
      })

      for (const id of [company.id, tree.sedeNorte.id, tree.almacenNorte.id])
        await expectProblem(await unitsApi(reader.token, company.slug).access(id), {
          status: 403,
          code: 'companies.forbidden',
        })
    })
  }

  it('@id:companies-73-18 an admin of Sede Norte sees the accesses of Sede Norte and of what it holds', async () => {
    const { company, tree } = await northwindWithPeople()
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    for (const id of [tree.sedeNorte.id, tree.almacenNorte.id, tree.oficinaNorte.id])
      expect((await unitsApi(branchAdmin.token, company.slug).access(id)).status).toBe(200)
  })

  // Decision 3 of #74: outside the branch, the accesses of a unit do not exist for the caller.
  it('@id:companies-73-18 an admin of Sede Norte gets 404 for Sede Sur, Finanzas and the company', async () => {
    const { company, tree } = await northwindWithPeople()
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    for (const id of [tree.sedeSur.id, tree.almacenSur.id, tree.finanzas.id, company.id])
      await expectProblem(await unitsApi(branchAdmin.token, company.slug).access(id), {
        status: 404,
        code: 'companies.not_found',
      })
  })

  it('@id:companies-73-19 an unknown unit is the 404 of one that does not exist', async () => {
    const { owner, company } = await ownCompany()

    await expectProblem(await unitsApi(owner.token, company.slug).access(crypto.randomUUID()), {
      status: 404,
      code: 'companies.not_found',
    })
  })
})
