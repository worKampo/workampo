import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import {
  addMember,
  type Company,
  ownCompany,
  page,
  seedNorthwind,
  type UnitRow,
  unitsApi,
} from '../units.test-support'

// Ticket #73: PATCH /api/t/:slug/units/:id, the name or the kind of a unit, one field at a time from the field
// that saves itself. Refused for the root, for whoever does not manage the unit, and for a sibling's name.

const stored = async (company: Company, id: string) =>
  (await shardUnits(company)).find((unit) => unit.id === id)

describe('PATCH /api/t/:slug/units/:id', () => {
  it.fails('@id:companies-73-6 the owner renames a unit, and the tree shows the new name', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const response = await unitsApi(owner.token, company.slug).update(tree.almacenNorte.id, {
      name: 'Almacén Central',
    })

    expect(response.status).toBe(200)
    expect(await response.json<UnitRow>()).toMatchObject({
      id: tree.almacenNorte.id,
      name: 'Almacén Central',
      kind: 'Área',
    })
    const names = (await page(owner.token, company.slug)).items.map((row) => row.name)
    expect(names).toContain('Almacén Central')
    expect(names).not.toContain('Almacén Norte')
  })

  it.fails('@id:companies-73-6 renaming keeps the place and the path of the unit and of what it holds', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const before = await shardUnits(company)

    const response = await unitsApi(owner.token, company.slug).update(tree.sedeNorte.id, {
      name: 'Sede Central',
    })

    expect(response.status).toBe(200)
    const after = await shardUnits(company)
    expect(after.map(({ id, parent_id, path }) => ({ id, parent_id, path }))).toEqual(
      before.map(({ id, parent_id, path }) => ({ id, parent_id, path })),
    )
  })

  it.fails('@id:companies-73-6 a unit changes the case of its own name: it never collides with itself', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const response = await unitsApi(owner.token, company.slug).update(tree.almacenNorte.id, {
      name: 'ALMACÉN NORTE',
    })

    expect(response.status).toBe(200)
    expect((await stored(company, tree.almacenNorte.id))?.name).toBe('ALMACÉN NORTE')
  })

  it.fails('@id:companies-73-6 the same name again writes nothing', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const before = await stored(company, tree.almacenNorte.id)

    const response = await unitsApi(owner.token, company.slug).update(tree.almacenNorte.id, {
      name: 'Almacén Norte',
    })

    expect(response.status).toBe(200)
    expect(await stored(company, tree.almacenNorte.id)).toEqual(before)
  })

  for (const [what, name] of [
    ['an empty name', ''],
    ['a blank name', '   '],
    ['a 61-character name', 'a'.repeat(61)],
  ] as const) {
    it.fails(`@id:companies-73-7 ${what} is refused and the unit keeps its name`, async () => {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)

      const response = await unitsApi(owner.token, company.slug).update(tree.almacenNorte.id, {
        name,
      })

      await expectProblem(response, { status: 400, code: 'companies.invalid_request' })
      expect((await stored(company, tree.almacenNorte.id))?.name).toBe('Almacén Norte')
    })
  }

  it.fails('@id:companies-73-7 the name of a sibling, in any case, is refused and nothing is saved', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const before = await shardUnits(company)

    for (const name of ['Oficina Norte', 'oficina norte'])
      await expectProblem(
        await unitsApi(owner.token, company.slug).update(tree.almacenNorte.id, { name }),
        { status: 409, code: 'companies.unit_name_taken' },
      )
    expect(await shardUnits(company)).toEqual(before)
  })

  it.fails('@id:companies-73-7 the name of a unit elsewhere in the tree is free', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const response = await unitsApi(owner.token, company.slug).update(tree.almacenNorte.id, {
      name: 'Almacén Sur',
    })

    expect(response.status).toBe(200)
  })

  it.fails('@id:companies-73-8 a new kind is saved and comes among the kinds of the company', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const response = await unitsApi(owner.token, company.slug).update(tree.finanzas.id, {
      kind: '  Departamento ',
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ name: 'Finanzas', kind: 'Departamento' })
    const { kinds } = await page(owner.token, company.slug)
    expect(kinds).toContain('Departamento')
    expect(kinds).not.toContain('Equipo')
  })

  for (const [what, kind] of [
    ['an empty kind', ' '],
    ['a 41-character kind', 'a'.repeat(41)],
  ] as const) {
    it.fails(`@id:companies-73-8 ${what} is refused and the unit keeps its kind`, async () => {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)

      await expectProblem(
        await unitsApi(owner.token, company.slug).update(tree.finanzas.id, { kind }),
        {
          status: 400,
          code: 'companies.invalid_request',
        },
      )
      expect((await stored(company, tree.finanzas.id))?.kind).toBe('Equipo')
    })
  }

  it.fails('@id:companies-73-16 the company, the root, is neither renamed nor given another kind', async () => {
    const { owner, company } = await ownCompany()
    await seedNorthwind(company)
    const before = await stored(company, company.id)

    for (const body of [{ name: 'Otra Empresa' }, { kind: 'Sede' }])
      await expectProblem(await unitsApi(owner.token, company.slug).update(company.id, body), {
        status: 403,
        code: 'companies.forbidden',
      })
    expect(await stored(company, company.id)).toEqual(before)
  })

  for (const role of ['member', 'viewer']) {
    it.fails(`@id:companies-73-17 a ${role} gets 403 and nothing changes`, async () => {
      const { company } = await ownCompany()
      const tree = await seedNorthwind(company)
      const reader = await addMember(company, {
        roles: [{ role }, { role, unitId: tree.sedeNorte.id }],
      })
      const before = await shardUnits(company)

      for (const body of [{ name: 'Otro' }, { kind: 'Otro' }])
        await expectProblem(
          await unitsApi(reader.token, company.slug).update(tree.almacenNorte.id, body),
          { status: 403, code: 'companies.forbidden' },
        )
      expect(await shardUnits(company)).toEqual(before)
    })
  }

  it.fails('@id:companies-73-18 an admin of Sede Norte renames what is inside it', async () => {
    const { company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    const response = await unitsApi(branchAdmin.token, company.slug).update(tree.almacenNorte.id, {
      name: 'Almacén Central',
    })

    expect(response.status).toBe(200)
  })

  it.fails('@id:companies-73-18 an admin of Sede Norte cannot change Sede Norte, Sede Sur or Finanzas', async () => {
    const { company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const before = await shardUnits(company)

    for (const id of [tree.sedeNorte.id, tree.sedeSur.id, tree.almacenSur.id, tree.finanzas.id])
      await expectProblem(
        await unitsApi(branchAdmin.token, company.slug).update(id, { name: 'Otro' }),
        {
          status: 403,
          code: 'companies.forbidden',
        },
      )
    expect(await shardUnits(company)).toEqual(before)
  })

  it.fails('@id:companies-73-19 an unknown unit is the 404 of one that does not exist', async () => {
    const { owner, company } = await ownCompany()

    await expectProblem(
      await unitsApi(owner.token, company.slug).update(crypto.randomUUID(), { name: 'Otro' }),
      { status: 404, code: 'companies.not_found' },
    )
  })
})
