import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import {
  addMember,
  insertUnit,
  ownCompany,
  page,
  rowNamed,
  seedNorthwind,
} from '../units.test-support'
import { activeUnits, deactivateApi } from './deactivate-unit.test-support'

// Ticket #73: POST /api/t/:slug/units/:id/deactivate, a unit and every unit inside it turned off in one write.
// Nothing is deleted and no path changes. Never the root, only by whoever manages the unit.

async function northwind() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)

  return { owner, company, tree }
}

describe('POST /api/t/:slug/units/:id/deactivate', () => {
  it.fails('@id:companies-73-13 the owner deactivates Sede Norte and the two units inside it go off with it', async () => {
    const { owner, company, tree } = await northwind()
    const before = await shardUnits(company)

    const response = await deactivateApi(owner.token, company.slug).deactivate(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    const active = await activeUnits(company)
    for (const off of [tree.sedeNorte, tree.almacenNorte, tree.oficinaNorte])
      expect(active.get(off.id)).toBe(false)
    for (const on of [tree.sedeSur, tree.almacenSur, tree.finanzas, tree.root])
      expect(active.get(on.id)).toBe(true)
    // Nothing deleted, nothing moved or renamed, and the rest of the rows as they were.
    const after = await shardUnits(company)
    expect(after).toHaveLength(before.length)
    const place = ({ id, parent_id, name, kind, path }: (typeof before)[number]) => ({
      id,
      parent_id,
      name,
      kind,
      path,
    })
    expect(after.map(place)).toEqual(before.map(place))
    const outside = new Set(
      [tree.sedeSur, tree.almacenSur, tree.finanzas, tree.root].map((u) => u.id),
    )
    expect(after.filter((unit) => outside.has(unit.id))).toEqual(
      before.filter((unit) => outside.has(unit.id)),
    )
  })

  it.fails('@id:companies-73-13 the list counts them as «Unidades desactivadas» and leaves them out of the active ones', async () => {
    const { owner, company, tree } = await northwind()
    const wasActive = (await page(owner.token, company.slug)).counts

    const response = await deactivateApi(owner.token, company.slug).deactivate(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    const units = await page(owner.token, company.slug)
    const { counts } = units
    expect(counts.off).toBe(3)
    expect(counts.active).toBe(wasActive.active - 3)
    expect(counts.all).toBe(wasActive.all)
    for (const name of ['Sede Norte', 'Almacén Norte', 'Oficina Norte'])
      expect(rowNamed(units, name).isActive).toBe(false)
  })

  it.fails('@id:companies-73-13 a unit with nothing inside turns off alone', async () => {
    const { owner, company, tree } = await northwind()

    const response = await deactivateApi(owner.token, company.slug).deactivate(tree.almacenNorte.id)

    expect(response.status).toBe(200)
    const active = await activeUnits(company)
    expect(active.get(tree.almacenNorte.id)).toBe(false)
    for (const on of [tree.sedeNorte, tree.oficinaNorte, tree.sedeSur, tree.finanzas])
      expect(active.get(on.id)).toBe(true)
  })

  it.fails('@id:companies-73-13 a unit already off inside the branch stays off and the rest of the branch goes off', async () => {
    const { owner, company, tree } = await northwind()
    const archivo = await insertUnit(company, {
      name: 'Archivo',
      kind: 'Área',
      parent: tree.sedeNorte,
      isActive: false,
    })

    const response = await deactivateApi(owner.token, company.slug).deactivate(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    const active = await activeUnits(company)
    for (const off of [tree.sedeNorte, tree.almacenNorte, tree.oficinaNorte, archivo])
      expect(active.get(off.id)).toBe(false)
  })

  it.fails('@id:companies-73-13 a unit whose name only starts like the branch is not turned off with it', async () => {
    const { owner, company, tree } = await northwind()
    const norteSur = await insertUnit(company, {
      name: 'Sede Norte Sur',
      kind: 'Sede',
      parent: tree.root,
    })

    const response = await deactivateApi(owner.token, company.slug).deactivate(tree.sedeNorte.id)

    expect(response.status).toBe(200)
    expect((await activeUnits(company)).get(norteSur.id)).toBe(true)
  })

  for (const role of ['member', 'viewer']) {
    it.fails(`@id:companies-73-17 a ${role} gets 403 and nothing turns off`, async () => {
      const { company, tree } = await northwind()
      const reader = await addMember(company, { roles: [{ role }] })
      const before = await shardUnits(company)

      await expectProblem(
        await deactivateApi(reader.token, company.slug).deactivate(tree.sedeNorte.id),
        { status: 403, code: 'companies.forbidden' },
      )

      expect(await shardUnits(company)).toEqual(before)
    })
  }

  it.fails('@id:companies-73-18 an admin of Sede Norte deactivates inside it, never Sede Norte nor anything outside it', async () => {
    const { company, tree } = await northwind()
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const api = deactivateApi(branchAdmin.token, company.slug)

    expect((await api.deactivate(tree.almacenNorte.id)).status).toBe(200)

    const after = await shardUnits(company)
    for (const forbidden of [tree.sedeNorte, tree.sedeSur, tree.almacenSur, tree.finanzas])
      await expectProblem(await api.deactivate(forbidden.id), {
        status: 403,
        code: 'companies.forbidden',
      })
    expect(await shardUnits(company)).toEqual(after)
    expect((await activeUnits(company)).get(tree.almacenNorte.id)).toBe(false)
  })

  it.fails('@id:companies-73-16 the root is refused even for the owner, and nothing turns off', async () => {
    const { owner, company, tree } = await northwind()
    const before = await shardUnits(company)

    await expectProblem(await deactivateApi(owner.token, company.slug).deactivate(tree.root.id), {
      status: 403,
      code: 'companies.forbidden',
    })

    expect(await shardUnits(company)).toEqual(before)
  })

  it.fails('@id:companies-73-19 an unknown unit is a 404', async () => {
    const { owner, company } = await northwind()

    await expectProblem(
      await deactivateApi(owner.token, company.slug).deactivate(crypto.randomUUID()),
      { status: 404, code: 'companies.not_found' },
    )
  })
})
