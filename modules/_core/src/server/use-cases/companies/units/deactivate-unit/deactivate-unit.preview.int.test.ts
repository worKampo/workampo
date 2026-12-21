import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import { addMember, insertUnit, ownCompany, seedNorthwind } from '../units.test-support'
import { deactivateApi } from './deactivate-unit.test-support'

// Ticket #73: GET /api/t/:slug/units/:id/deactivate-preview, what the dialog of «Desactivar…» says before
// deactivating: how many units turn off (the unit and the active ones inside it) and how many people lose all
// the access they had, because it was only inside the branch. Served like the deactivation: only to whoever may
// deactivate the unit.

async function northwindWithPeople() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  // Iván has an access only in Almacén Norte.
  await addMember(company, {
    roles: [{ role: 'member', unitId: tree.almacenNorte.id }],
    name: 'Iván',
  })
  // Carla has one there and another in Sede Sur; Rosa administers the whole company.
  await addMember(company, {
    roles: [
      { role: 'member', unitId: tree.almacenNorte.id },
      { role: 'member', unitId: tree.sedeSur.id },
    ],
    name: 'Carla',
  })
  await addMember(company, { roles: [{ role: 'admin' }], name: 'Rosa' })

  return { owner, company, tree }
}

describe('GET /api/t/:slug/units/:id/deactivate-preview', () => {
  it('@id:companies-73-13 Sede Norte: 3 units turn off and the 1 person with the access only there loses it', async () => {
    const { owner, company, tree } = await northwindWithPeople()

    const response = await deactivateApi(owner.token, company.slug).preview(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      units: 3,
      people: 1,
      previewMark: expect.stringMatching(/^[0-9a-f]{64}$/),
    })
  })

  it('@id:companies-73-13 a unit with nothing inside counts itself', async () => {
    const { owner, company, tree } = await northwindWithPeople()

    const response = await deactivateApi(owner.token, company.slug).preview(tree.oficinaNorte.id)

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ units: 1, people: 0 })
  })

  it('@id:companies-73-13 the units already off inside the branch are not counted', async () => {
    const { owner, company, tree } = await northwindWithPeople()
    await insertUnit(company, {
      name: 'Archivo',
      kind: 'Área',
      parent: tree.sedeNorte,
      isActive: false,
    })

    const response = await deactivateApi(owner.token, company.slug).preview(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ units: 3, people: 1 })
  })

  it('@id:companies-73-13 the preview turns nothing off', async () => {
    const { owner, company, tree } = await northwindWithPeople()
    const before = await shardUnits(company)

    const response = await deactivateApi(owner.token, company.slug).preview(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    expect(await shardUnits(company)).toEqual(before)
  })

  for (const role of ['member', 'viewer']) {
    it(`@id:companies-73-17 a ${role} gets 403: what a deactivation changes is an access`, async () => {
      const { company, tree } = await northwindWithPeople()
      const reader = await addMember(company, { roles: [{ role }] })

      await expectProblem(
        await deactivateApi(reader.token, company.slug).preview(tree.sedeNorte.id),
        { status: 403, code: 'companies.forbidden' },
      )
    })
  }

  it('@id:companies-73-18 an admin of Sede Norte sees the preview of what is inside it, not of Sede Norte nor of the rest', async () => {
    const { company, tree } = await northwindWithPeople()
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const api = deactivateApi(branchAdmin.token, company.slug)

    expect((await api.preview(tree.almacenNorte.id)).status).toBe(200)
    for (const forbidden of [tree.sedeNorte, tree.sedeSur, tree.finanzas])
      await expectProblem(await api.preview(forbidden.id), {
        status: 403,
        code: 'companies.forbidden',
      })
  })

  it('@id:companies-73-16 the root has no preview, even for the owner', async () => {
    const { owner, company, tree } = await northwindWithPeople()

    await expectProblem(await deactivateApi(owner.token, company.slug).preview(tree.root.id), {
      status: 403,
      code: 'companies.forbidden',
    })
  })

  it('@id:companies-73-19 an unknown unit is a 404', async () => {
    const { owner, company } = await northwindWithPeople()

    await expectProblem(
      await deactivateApi(owner.token, company.slug).preview(crypto.randomUUID()),
      { status: 404, code: 'companies.not_found' },
    )
  })
})
