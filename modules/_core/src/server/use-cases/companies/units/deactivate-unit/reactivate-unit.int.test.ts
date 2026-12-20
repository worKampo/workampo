import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import { addMember, ownCompany, seedNorthwind } from '../units.test-support'
import { activeUnits, deactivateApi } from './deactivate-unit.test-support'

// Ticket #73: POST /api/t/:slug/units/:id/reactivate, only the unit, and only when the unit above it is on.
// What it held stays off until each one is reactivated. Never the root, only by whoever manages the unit.

// Northwind with Sede Norte, and so Almacén Norte and Oficina Norte, deactivated by its owner.
async function northwindWithSedeNorteOff() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  await deactivateApi(owner.token, company.slug).deactivate(tree.sedeNorte.id)

  return { owner, company, tree }
}

describe('POST /api/t/:slug/units/:id/reactivate', () => {
  it('@id:companies-73-14 reactivating Sede Norte turns on only it, and the units inside stay off', async () => {
    const { owner, company, tree } = await northwindWithSedeNorteOff()
    const before = await shardUnits(company)

    const response = await deactivateApi(owner.token, company.slug).reactivate(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    const active = await activeUnits(company)
    expect(active.get(tree.sedeNorte.id)).toBe(true)
    expect(active.get(tree.almacenNorte.id)).toBe(false)
    expect(active.get(tree.oficinaNorte.id)).toBe(false)
    const others = (rows: typeof before) => rows.filter((unit) => unit.id !== tree.sedeNorte.id)
    expect(others(await shardUnits(company)).map(({ is_active }) => is_active)).toEqual(
      others(before).map(({ is_active }) => is_active),
    )
  })

  it('@id:companies-73-14 each unit inside is reactivated by itself, once the one above is on', async () => {
    const { owner, company, tree } = await northwindWithSedeNorteOff()
    const api = deactivateApi(owner.token, company.slug)
    expect((await api.reactivate(tree.sedeNorte.id)).status).toBe(200)

    expect((await api.reactivate(tree.almacenNorte.id)).status).toBe(200)

    const active = await activeUnits(company)
    expect(active.get(tree.almacenNorte.id)).toBe(true)
    expect(active.get(tree.oficinaNorte.id)).toBe(false)
  })

  it('@id:companies-73-15 a unit under a unit that is off is refused with 409 and stays off', async () => {
    const { owner, company, tree } = await northwindWithSedeNorteOff()
    const before = await shardUnits(company)

    for (const unit of [tree.almacenNorte, tree.oficinaNorte])
      await expectProblem(await deactivateApi(owner.token, company.slug).reactivate(unit.id), {
        status: 409,
        code: 'companies.unit_inactive_parent',
      })

    expect(await shardUnits(company)).toEqual(before)
  })

  for (const role of ['member', 'viewer']) {
    it(`@id:companies-73-17 a ${role} gets 403 and nothing turns on`, async () => {
      const { company, tree } = await northwindWithSedeNorteOff()
      const reader = await addMember(company, { roles: [{ role }] })
      const before = await shardUnits(company)

      await expectProblem(
        await deactivateApi(reader.token, company.slug).reactivate(tree.sedeNorte.id),
        { status: 403, code: 'companies.forbidden' },
      )

      expect(await shardUnits(company)).toEqual(before)
    })
  }

  it('@id:companies-73-18 an admin of Sede Norte reactivates what is inside it, never Sede Norte', async () => {
    const { owner, company, tree } = await northwindWithSedeNorteOff()
    // The owner turns Sede Norte on again; the admin turns Almacén Norte off and on, but cannot touch Sede Norte.
    await deactivateApi(owner.token, company.slug).reactivate(tree.sedeNorte.id)
    // A viewer access in Sede Sur keeps the admin in the company while Sede Norte is off (E20).
    const branchAdmin = await addMember(company, {
      roles: [
        { role: 'admin', unitId: tree.sedeNorte.id },
        { role: 'viewer', unitId: tree.sedeSur.id },
      ],
    })
    const api = deactivateApi(branchAdmin.token, company.slug)

    expect((await api.reactivate(tree.almacenNorte.id)).status).toBe(200)

    await deactivateApi(owner.token, company.slug).deactivate(tree.sedeNorte.id)
    await expectProblem(await api.reactivate(tree.sedeNorte.id), {
      status: 403,
      code: 'companies.forbidden',
    })
  })

  it('@id:companies-73-16 the root cannot be reactivated, even by the owner', async () => {
    const { owner, company, tree } = await northwindWithSedeNorteOff()

    await expectProblem(await deactivateApi(owner.token, company.slug).reactivate(tree.root.id), {
      status: 403,
      code: 'companies.forbidden',
    })
  })

  it('@id:companies-73-19 an unknown unit is a 404', async () => {
    const { owner, company } = await northwindWithSedeNorteOff()

    await expectProblem(
      await deactivateApi(owner.token, company.slug).reactivate(crypto.randomUUID()),
      { status: 404, code: 'companies.not_found' },
    )
  })
})
