import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, ownCompany, seedNorthwind, unitsApi } from './units/units.test-support'

// Ticket #73, E20: after the active member, requireMember asks one thing more: does the member have an assignment
// on a unit that is on? If not, 403 `companies.no_access` with the name of the company, so the page can say «Ya no
// tienes acceso en …». A company with no root (half created) keeps the path it had, and whoever is not a member
// still gets the 404 first. The units list is the company route these tests call.

const setUnit = (id: string, isActive: boolean) =>
  env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = ? WHERE id = ?')
    .bind(isActive ? 1 : 0, id)
    .run()

async function northwindWithPeople() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  // Iván's only access is Almacén Norte; Carla has it there and in Sede Sur; Rosa has the whole company.
  const ivan = await addMember(company, {
    roles: [{ role: 'member', unitId: tree.almacenNorte.id }],
    name: 'Iván',
  })
  const carla = await addMember(company, {
    roles: [
      { role: 'member', unitId: tree.almacenNorte.id },
      { role: 'viewer', unitId: tree.sedeSur.id },
    ],
    name: 'Carla',
  })
  const rosa = await addMember(company, { roles: [{ role: 'viewer' }], name: 'Rosa' })

  return { owner, company, tree, ivan, carla, rosa }
}

describe('requireMember with the units of the member off', () => {
  it.fails('@id:companies-73-20 a member whose only unit is off gets 403 no_access with the name of the company', async () => {
    const { company, tree, ivan } = await northwindWithPeople()
    await setUnit(tree.almacenNorte.id, false)

    const response = await unitsApi(ivan.token, company.slug).list()

    expect(response.status).toBe(403)
    expect(response.headers.get('Content-Type')).toContain('application/problem+json')
    expect(await response.json()).toMatchObject({
      code: 'companies.no_access',
      company: 'Northwind Logistics',
    })
  })

  it.fails('@id:companies-73-20 the unit above being off is enough: the access is in a unit that is off with it', async () => {
    const { company, tree, ivan } = await northwindWithPeople()
    await setUnit(tree.sedeNorte.id, false)
    await setUnit(tree.almacenNorte.id, false)

    const response = await unitsApi(ivan.token, company.slug).list()

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'companies.no_access' })
  })

  it.fails('@id:companies-73-20 when the unit is reactivated the member goes in again', async () => {
    const { company, tree, ivan } = await northwindWithPeople()
    await setUnit(tree.almacenNorte.id, false)
    expect((await unitsApi(ivan.token, company.slug).list()).status).toBe(403)

    await setUnit(tree.almacenNorte.id, true)

    expect((await unitsApi(ivan.token, company.slug).list()).status).toBe(200)
  })

  it.fails('@id:companies-73-20 an access left on a unit that is on, or on the whole company, keeps the member in', async () => {
    const { owner, company, tree, carla, rosa } = await northwindWithPeople()
    await setUnit(tree.almacenNorte.id, false)
    await setUnit(tree.sedeNorte.id, false)

    // Carla still has Sede Sur; Rosa, the company; the owner, the company too.
    for (const person of [carla, rosa, owner])
      expect((await unitsApi(person.token, company.slug).list()).status).toBe(200)
    // The same request with the access that is off is the 403 above.
    await setUnit(tree.sedeSur.id, false)
    expect((await unitsApi(carla.token, company.slug).list()).status).toBe(403)
  })

  it.fails('@id:companies-73-20 a member with no assignment at all gets 403 no_access too', async () => {
    const { company } = await northwindWithPeople()
    const nobody = await addMember(company, { roles: [], name: 'Nadie' })

    const response = await unitsApi(nobody.token, company.slug).list()

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({
      code: 'companies.no_access',
      company: 'Northwind Logistics',
    })
  })

  it('@id:companies-73-20 whoever is not a member still gets the 404 of a company that does not exist, never the 403', async () => {
    const { company, tree } = await northwindWithPeople()
    await setUnit(tree.almacenNorte.id, false)
    const contoso = await ownCompany('Contoso')

    const foreign = await unitsApi(contoso.owner.token, company.slug).list()
    const missing = await unitsApi(contoso.owner.token, 'missing-company').list()

    expect(foreign.status).toBe(404)
    expect(await foreign.text()).toBe(await missing.text())
  })

  it.fails('@id:companies-73-20 the 403 never carries the name of another company', async () => {
    const { company, tree, ivan } = await northwindWithPeople()
    const contoso = await ownCompany('Contoso')
    await setUnit(tree.almacenNorte.id, false)

    const response = await unitsApi(ivan.token, company.slug).list()

    expect(response.status).toBe(403)
    expect(JSON.stringify(await response.json())).not.toContain(contoso.company.name)
  })
})
