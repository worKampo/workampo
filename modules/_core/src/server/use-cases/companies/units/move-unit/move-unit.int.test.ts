import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { expectConsistentTree, shardUnits } from '../units.shard.test-support'
import {
  addMember,
  type Company,
  insertUnit,
  ownCompany,
  rootOf,
  seedNorthwind,
  unitsApi,
} from '../units.test-support'

// Ticket #73: POST /api/t/:slug/units/:id/move, a unit and everything inside it under another parent. Never into
// itself, its branch or an inactive unit, never next to a sibling with its name, never the root; the caller
// manages the unit and inside the new place.

const unitOf = async (company: Company, id: string) =>
  (await shardUnits(company)).find((unit) => unit.id === id)

describe('POST /api/t/:slug/units/:id/move', () => {
  it.fails('@id:companies-73-10 the owner moves Almacén Norte into Sede Sur, and what it holds goes with it', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const pasillo = await insertUnit(company, {
      name: 'Pasillo 1',
      kind: 'Zona',
      parent: tree.almacenNorte,
    })
    const estante = await insertUnit(company, { name: 'Estante A', kind: 'Zona', parent: pasillo })

    const response = await unitsApi(owner.token, company.slug).move(
      tree.almacenNorte.id,
      tree.sedeSur.id,
    )

    expect(response.status).toBe(200)
    const moved = `${tree.sedeSur.path}${tree.almacenNorte.id}/`
    expect(await unitOf(company, tree.almacenNorte.id)).toMatchObject({
      parent_id: tree.sedeSur.id,
      path: moved,
    })
    expect(await unitOf(company, pasillo.id)).toMatchObject({
      parent_id: tree.almacenNorte.id,
      path: `${moved}${pasillo.id}/`,
    })
    expect((await unitOf(company, estante.id))?.path).toBe(`${moved}${pasillo.id}/${estante.id}/`)
    expectConsistentTree(await shardUnits(company))
  })

  it.fails('@id:companies-73-10 moving touches nothing outside the branch that moves', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const before = await shardUnits(company)

    const response = await unitsApi(owner.token, company.slug).move(
      tree.almacenNorte.id,
      tree.sedeSur.id,
    )

    expect(response.status).toBe(200)
    const untouched = (rows: Awaited<ReturnType<typeof shardUnits>>) =>
      rows.filter((unit) => unit.id !== tree.almacenNorte.id)
    expect(untouched(await shardUnits(company))).toEqual(untouched(before))
  })

  it.fails('@id:companies-73-10 a unit moves up to right under the company', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const response = await unitsApi(owner.token, company.slug).move(
      tree.almacenNorte.id,
      company.id,
    )

    expect(response.status).toBe(200)
    expect((await unitOf(company, tree.almacenNorte.id))?.path).toBe(
      `${company.id}/${tree.almacenNorte.id}/`,
    )
  })

  it.fails('@id:companies-73-9 moving to the place it already is changes nothing and is refused', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const before = await shardUnits(company)

    await expectProblem(
      await unitsApi(owner.token, company.slug).move(tree.almacenNorte.id, tree.sedeNorte.id),
      { status: 400, code: 'companies.invalid_request' },
    )
    expect(await shardUnits(company)).toEqual(before)
  })

  for (const [what, target] of [
    ['into what it holds', 'almacenNorte'],
    ['into itself', 'sedeNorte'],
  ] as const) {
    it.fails(`@id:companies-73-12 Sede Norte cannot move ${what}, and nothing changes`, async () => {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)
      const before = await shardUnits(company)

      await expectProblem(
        await unitsApi(owner.token, company.slug).move(tree.sedeNorte.id, tree[target].id),
        { status: 409, code: 'companies.unit_move_cycle' },
      )
      expect(await shardUnits(company)).toEqual(before)
    })
  }

  it.fails('@id:companies-73-12 Sede Norte cannot move into a unit deep inside it', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const pasillo = await insertUnit(company, {
      name: 'Pasillo 1',
      kind: 'Zona',
      parent: tree.almacenNorte,
    })
    const before = await shardUnits(company)

    await expectProblem(
      await unitsApi(owner.token, company.slug).move(tree.sedeNorte.id, pasillo.id),
      {
        status: 409,
        code: 'companies.unit_move_cycle',
      },
    )
    expect(await shardUnits(company)).toEqual(before)
  })

  it.fails('@id:companies-73-12 a unit cannot move into an inactive one, and nothing changes', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const archivo = await insertUnit(company, {
      name: 'Archivo',
      kind: 'Sede',
      parent: rootOf(company),
      isActive: false,
    })
    const before = await shardUnits(company)

    await expectProblem(
      await unitsApi(owner.token, company.slug).move(tree.almacenNorte.id, archivo.id),
      { status: 409, code: 'companies.unit_inactive_parent' },
    )
    expect(await shardUnits(company)).toEqual(before)
  })

  it.fails('@id:companies-73-12 a unit cannot land next to a sibling with its name in another case', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    await insertUnit(company, { name: 'ALMACÉN NORTE', kind: 'Área', parent: tree.sedeSur })
    const before = await shardUnits(company)

    await expectProblem(
      await unitsApi(owner.token, company.slug).move(tree.almacenNorte.id, tree.sedeSur.id),
      { status: 409, code: 'companies.unit_name_taken' },
    )
    expect(await shardUnits(company)).toEqual(before)
  })

  it.fails('@id:companies-73-12 an unknown target is the 404 of a unit that does not exist', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const before = await shardUnits(company)

    await expectProblem(
      await unitsApi(owner.token, company.slug).move(tree.almacenNorte.id, crypto.randomUUID()),
      { status: 404, code: 'companies.not_found' },
    )
    expect(await shardUnits(company)).toEqual(before)
  })

  it.fails('@id:companies-73-16 the company, the root, never moves', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const before = await shardUnits(company)

    await expectProblem(
      await unitsApi(owner.token, company.slug).move(company.id, tree.sedeSur.id),
      {
        status: 403,
        code: 'companies.forbidden',
      },
    )
    expect(await shardUnits(company)).toEqual(before)
  })

  for (const role of ['member', 'viewer']) {
    it.fails(`@id:companies-73-17 a ${role} gets 403 and nothing moves`, async () => {
      const { company } = await ownCompany()
      const tree = await seedNorthwind(company)
      const reader = await addMember(company, {
        roles: [{ role }, { role, unitId: tree.sedeNorte.id }],
      })
      const before = await shardUnits(company)

      await expectProblem(
        await unitsApi(reader.token, company.slug).move(tree.almacenNorte.id, tree.oficinaNorte.id),
        { status: 403, code: 'companies.forbidden' },
      )
      expect(await shardUnits(company)).toEqual(before)
    })
  }

  it.fails('@id:companies-73-18 an admin of Sede Norte moves a unit inside Sede Norte', async () => {
    const { company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    const response = await unitsApi(branchAdmin.token, company.slug).move(
      tree.almacenNorte.id,
      tree.oficinaNorte.id,
    )

    expect(response.status).toBe(200)
    expect((await unitOf(company, tree.almacenNorte.id))?.parent_id).toBe(tree.oficinaNorte.id)
  })

  it.fails('@id:companies-73-18 an admin of Sede Norte moves a unit back up to Sede Norte itself', async () => {
    const { company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const pasillo = await insertUnit(company, {
      name: 'Pasillo 1',
      kind: 'Zona',
      parent: tree.almacenNorte,
    })
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    const response = await unitsApi(branchAdmin.token, company.slug).move(
      pasillo.id,
      tree.sedeNorte.id,
    )

    expect(response.status).toBe(200)
  })

  for (const [what, unit, target] of [
    ['move Sede Norte itself', 'sedeNorte', 'finanzas'],
    ['move a unit of its branch out of it', 'almacenNorte', 'sedeSur'],
    ['move a unit of its branch up to the company', 'almacenNorte', 'root'],
    ['move a unit from outside into its branch', 'finanzas', 'almacenNorte'],
    ['move units outside its branch', 'almacenSur', 'finanzas'],
  ] as const) {
    it.fails(`@id:companies-73-18 an admin of Sede Norte cannot ${what}`, async () => {
      const { company } = await ownCompany()
      const tree = await seedNorthwind(company)
      const branchAdmin = await addMember(company, {
        roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
      })
      const before = await shardUnits(company)

      await expectProblem(
        await unitsApi(branchAdmin.token, company.slug).move(tree[unit].id, tree[target].id),
        { status: 403, code: 'companies.forbidden' },
      )
      expect(await shardUnits(company)).toEqual(before)
    })
  }
})
