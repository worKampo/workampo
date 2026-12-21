import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import {
  addMember,
  insertUnit,
  ownCompany,
  page,
  rootOf,
  rowNamed,
  seedNorthwind,
  type UnitRow,
  unitsApi,
} from '../units.test-support'

// Ticket #73: POST /api/t/:slug/units, a unit inside another, with its code. Refused when the caller does not
// manage inside the parent, the parent is unknown or inactive, or a sibling has the name.

const CODE = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/

describe('POST /api/t/:slug/units', () => {
  it('@id:companies-73-3 the owner creates a unit inside another, active and with its code', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const response = await unitsApi(owner.token, company.slug).create({
      parentId: tree.sedeNorte.id,
      name: 'Almacén Este',
      kind: 'Área',
    })

    expect(response.status).toBe(201)
    const created = await response.json<UnitRow>()
    expect(created).toMatchObject({
      parentId: tree.sedeNorte.id,
      name: 'Almacén Este',
      kind: 'Área',
      isActive: true,
      isRoot: false,
    })
    expect(created.code).toMatch(CODE)
    const stored = (await shardUnits(company)).find((unit) => unit.id === created.id)
    expect(stored).toMatchObject({
      parent_id: tree.sedeNorte.id,
      path: `${tree.sedeNorte.path}${created.id}/`,
      is_active: 1,
    })
    expect(rowNamed(await page(owner.token, company.slug), 'Almacén Este').code).toBe(created.code)
  })

  it('@id:companies-73-3 a unit right under the company, and two units get two codes', async () => {
    const { owner, company } = await ownCompany()

    const first = await unitsApi(owner.token, company.slug).create({
      parentId: company.id,
      name: 'Sede Norte',
      kind: 'Sede',
    })
    const second = await unitsApi(owner.token, company.slug).create({
      parentId: company.id,
      name: 'Sede Sur',
      kind: 'Sede',
    })

    expect(first.status).toBe(201)
    expect(second.status).toBe(201)
    const [a, b] = [await first.json<UnitRow>(), await second.json<UnitRow>()]
    expect(a.parentId).toBe(company.id)
    expect(a.code).not.toBe(b.code)
  })

  it('@id:companies-73-3 the name and the kind are trimmed', async () => {
    const { owner, company } = await ownCompany()

    const response = await unitsApi(owner.token, company.slug).create({
      parentId: company.id,
      name: '  Finanzas  ',
      kind: ' Equipo ',
    })

    expect(await response.json()).toMatchObject({ name: 'Finanzas', kind: 'Equipo' })
  })

  it('@id:companies-73-3 a 60-character name with accents and markup is kept exactly as text', async () => {
    const { owner, company } = await ownCompany()
    const name = `<b>Ñandú</b> Ελλάδα 日本 ${'é'.repeat(37)}`
    expect([...name]).toHaveLength(60)

    const response = await unitsApi(owner.token, company.slug).create({
      parentId: company.id,
      name,
      kind: 'ñ'.repeat(40),
    })

    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ name, kind: 'ñ'.repeat(40) })
  })

  for (const [what, body] of [
    ['an empty name', { name: '   ', kind: 'Área' }],
    ['a 61-character name', { name: 'a'.repeat(61), kind: 'Área' }],
    ['an empty kind', { name: 'Almacén Este', kind: '' }],
    ['a 41-character kind', { name: 'Almacén Este', kind: 'a'.repeat(41) }],
    ['no name', { kind: 'Área' }],
    ['a name that is not text', { name: 42, kind: 'Área' }],
  ] as const) {
    it(`@id:companies-73-3 ${what} is refused and nothing is created`, async () => {
      const { owner, company } = await ownCompany()

      const response = await unitsApi(owner.token, company.slug).create({
        parentId: company.id,
        ...body,
      })

      await expectProblem(response, { status: 400, code: 'companies.invalid_request' })
      expect(await shardUnits(company)).toHaveLength(1)
    })
  }

  it('@id:companies-73-3 a body that is not JSON is refused by the platform', async () => {
    const { owner, company } = await ownCompany()

    await expectProblem(await unitsApi(owner.token, company.slug).create('{"name":'), {
      status: 400,
      code: 'api.malformed_json',
    })
    expect(await shardUnits(company)).toHaveLength(1)
  })

  it('@id:companies-73-4 a sibling with the same name in another case takes it, and nothing is created', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const before = await shardUnits(company)

    const response = await unitsApi(owner.token, company.slug).create({
      parentId: tree.sedeNorte.id,
      name: 'almacén norte',
      kind: 'Área',
    })

    await expectProblem(response, { status: 409, code: 'companies.unit_name_taken' })
    expect(await shardUnits(company)).toEqual(before)
  })

  it('@id:companies-73-4 the same name with its accent typed apart (NFD) takes it too, and is stored in NFC', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const api = unitsApi(owner.token, company.slug)

    const decomposed = await api.create({
      parentId: tree.sedeNorte.id,
      name: 'Almace\u0301n Norte',
      kind: 'Área',
    })
    await expectProblem(decomposed, { status: 409, code: 'companies.unit_name_taken' })

    const created = await api.create({
      parentId: tree.sedeNorte.id,
      name: 'Sala E\u0301',
      kind: 'Área',
    })
    expect(await created.json()).toMatchObject({ name: 'Sala É' })
    const again = await api.create({ parentId: tree.sedeNorte.id, name: 'sala é', kind: 'Área' })
    await expectProblem(again, { status: 409, code: 'companies.unit_name_taken' })
  })

  it('@id:companies-73-4 the same name inside another unit is free', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const response = await unitsApi(owner.token, company.slug).create({
      parentId: tree.sedeSur.id,
      name: 'almacén norte',
      kind: 'Área',
    })

    expect(response.status).toBe(201)
  })

  it('@id:companies-73-12 a unit cannot be created inside an inactive one', async () => {
    const { owner, company } = await ownCompany()
    const archivo = await insertUnit(company, {
      name: 'Archivo',
      kind: 'Sede',
      parent: rootOf(company),
      isActive: false,
    })
    const before = await shardUnits(company)

    const response = await unitsApi(owner.token, company.slug).create({
      parentId: archivo.id,
      name: 'Estantería',
      kind: 'Área',
    })

    await expectProblem(response, { status: 409, code: 'companies.unit_inactive_parent' })
    expect(await shardUnits(company)).toEqual(before)
  })

  it('@id:companies-73-12 an unknown parent is the 404 of a unit that does not exist', async () => {
    const { owner, company } = await ownCompany()

    const response = await unitsApi(owner.token, company.slug).create({
      parentId: crypto.randomUUID(),
      name: 'Almacén Este',
      kind: 'Área',
    })

    await expectProblem(response, { status: 404, code: 'companies.not_found' })
    expect(await shardUnits(company)).toHaveLength(1)
  })

  for (const role of ['member', 'viewer']) {
    it(`@id:companies-73-17 a ${role} gets 403 and nothing is created`, async () => {
      const { company } = await ownCompany()
      const tree = await seedNorthwind(company)
      const reader = await addMember(company, {
        roles: [{ role }, { role, unitId: tree.sedeNorte.id }],
      })
      const before = await shardUnits(company)

      for (const parentId of [company.id, tree.sedeNorte.id])
        await expectProblem(
          await unitsApi(reader.token, company.slug).create({
            parentId,
            name: 'Nueva',
            kind: 'Área',
          }),
          { status: 403, code: 'companies.forbidden' },
        )
      expect(await shardUnits(company)).toEqual(before)
    })
  }

  it('@id:companies-73-18 an admin of Sede Norte creates inside Sede Norte and deeper', async () => {
    const { company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    const inside = await unitsApi(branchAdmin.token, company.slug).create({
      parentId: tree.sedeNorte.id,
      name: 'Almacén Este',
      kind: 'Área',
    })
    const deeper = await unitsApi(branchAdmin.token, company.slug).create({
      parentId: tree.almacenNorte.id,
      name: 'Pasillo 1',
      kind: 'Zona',
    })

    expect(inside.status).toBe(201)
    expect(deeper.status).toBe(201)
  })

  it('@id:companies-73-18 an admin of Sede Norte cannot create beside it, outside it or in the company', async () => {
    const { company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const before = await shardUnits(company)

    for (const parentId of [company.id, tree.sedeSur.id, tree.almacenSur.id, tree.finanzas.id])
      await expectProblem(
        await unitsApi(branchAdmin.token, company.slug).create({
          parentId,
          name: 'Nueva',
          kind: 'Área',
        }),
        { status: 403, code: 'companies.forbidden' },
      )
    expect(await shardUnits(company)).toEqual(before)
  })
})
