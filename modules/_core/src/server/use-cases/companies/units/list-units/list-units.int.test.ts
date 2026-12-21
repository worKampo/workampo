import { describe, expect, it } from 'vitest'
import {
  addMember,
  insertUnit,
  ownCompany,
  page,
  rootOf,
  rowNamed,
  seedNorthwind,
  unitsApi,
} from '../units.test-support'

// Ticket #73: GET /api/t/:slug/units, the whole tree of the company for Empresa › Estructura, root first. The
// accesses of a row (its administrators, whether it has any, its people) go only to whoever manages inside it.

const NAMES = [
  'Northwind Logistics',
  'Sede Norte',
  'Almacén Norte',
  'Oficina Norte',
  'Sede Sur',
  'Almacén Sur',
  'Finanzas',
]

describe('GET /api/t/:slug/units', () => {
  it('@id:companies-73-1 gives the owner the whole tree, the company first as its root', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const units = await page(owner.token, company.slug)

    expect(units.items[0]).toMatchObject({
      id: company.id,
      parentId: null,
      name: 'Northwind Logistics',
      isRoot: true,
      isActive: true,
      code: null,
    })
    expect(units.items.map((row) => row.name).sort()).toEqual([...NAMES].sort())
    expect(rowNamed(units, 'Sede Norte')).toMatchObject({
      id: tree.sedeNorte.id,
      parentId: company.id,
      kind: 'Sede',
      isRoot: false,
      isActive: true,
    })
    expect(rowNamed(units, 'Almacén Norte')).toMatchObject({
      parentId: tree.sedeNorte.id,
      kind: 'Área',
    })
    expect(rowNamed(units, 'Almacén Sur').parentId).toBe(tree.sedeSur.id)
  })

  it('@id:companies-73-1 a parent always comes before what it holds', async () => {
    const { owner, company } = await ownCompany()
    await seedNorthwind(company)

    const units = await page(owner.token, company.slug)

    const position = new Map(units.items.map((row, index) => [row.id, index]))
    for (const row of units.items)
      if (row.parentId) expect(position.get(row.parentId)).toBeLessThan(position.get(row.id) ?? -1)
  })

  it('@id:companies-73-1 each row carries its administrators, on it or above, without the whole company ones, and its people', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    await addMember(company, { roles: [{ role: 'admin', unitId: tree.sedeNorte.id }], name: 'Bea' })
    await addMember(company, {
      roles: [{ role: 'member', unitId: tree.sedeNorte.id }],
      name: 'Eva',
    })
    await addMember(company, { roles: [{ role: 'admin' }], name: 'Rosa' })

    const units = await page(owner.token, company.slug)

    expect(rowNamed(units, 'Sede Norte')).toMatchObject({
      admins: [{ name: 'Bea' }],
      hasAdmin: true,
      people: 2,
    })
    expect(rowNamed(units, 'Almacén Norte')).toMatchObject({
      admins: [{ name: 'Bea' }],
      hasAdmin: true,
      adminFrom: 'Sede Norte',
      people: 0,
    })
    expect(rowNamed(units, 'Sede Norte')).not.toHaveProperty('adminFrom')
    expect(rowNamed(units, 'Sede Sur')).toMatchObject({ admins: [], hasAdmin: false, people: 0 })
  })

  it('@id:companies-73-1 the owner manages every unit but the root, and creates anywhere', async () => {
    const { owner, company } = await ownCompany()
    await seedNorthwind(company)

    const units = await page(owner.token, company.slug)

    expect(units.scope).toEqual({ manageAnywhere: true, branch: null })
    expect(units.items[0]).toMatchObject({ manage: false, manageInside: true })
    for (const row of units.items.slice(1))
      expect(row).toMatchObject({ manage: true, manageInside: true })
  })

  it('@id:companies-73-1 the figures count the units without the company: active, without administrator, inactive and all', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    await insertUnit(company, {
      name: 'Archivo',
      kind: 'Sede',
      parent: rootOf(company),
      isActive: false,
    })
    await addMember(company, { roles: [{ role: 'admin', unitId: tree.sedeNorte.id }] })

    const units = await page(owner.token, company.slug)

    // Without administrator: Sede Sur, Almacén Sur and Finanzas; the inactive Archivo is not counted there.
    expect(units.counts).toEqual({ active: 6, noAdmin: 3, off: 1, all: 7 })
    expect(rowNamed(units, 'Archivo')).toMatchObject({ isActive: false })
  })

  it('@id:companies-73-21 an admin of the whole company gives no unit an administrator', async () => {
    const { owner, company } = await ownCompany()
    await seedNorthwind(company)
    await addMember(company, { roles: [{ role: 'admin' }], name: 'Rosa' })
    await addMember(company, { roles: [{ role: 'owner' }], name: 'Olga' })

    const units = await page(owner.token, company.slug)

    expect(units.counts.noAdmin).toBe(6)
    for (const row of units.items.slice(1)) expect(row.hasAdmin).toBe(false)
  })

  it('@id:companies-73-21 a member of a unit is no administrator of it', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    await addMember(company, { roles: [{ role: 'member', unitId: tree.finanzas.id }] })
    await addMember(company, { roles: [{ role: 'admin', unitId: tree.almacenSur.id }] })

    const units = await page(owner.token, company.slug)

    expect(rowNamed(units, 'Finanzas').hasAdmin).toBe(false)
    expect(rowNamed(units, 'Almacén Sur').hasAdmin).toBe(true)
    expect(rowNamed(units, 'Sede Sur').hasAdmin).toBe(false)
    expect(units.counts.noAdmin).toBe(5)
  })

  it('@id:companies-589-1 a company without units gives only its root, and every figure is zero', async () => {
    const { owner, company } = await ownCompany()

    const units = await page(owner.token, company.slug)

    expect(units.items).toHaveLength(1)
    expect(units.items[0]).toMatchObject({ id: company.id, isRoot: true })
    expect(units.counts).toEqual({ active: 0, noAdmin: 0, off: 0, all: 0 })
  })

  it('@id:companies-73-8 the kinds the company uses come once each, without the company one', async () => {
    const { owner, company } = await ownCompany()
    await seedNorthwind(company)

    const units = await page(owner.token, company.slug)

    expect([...units.kinds].sort()).toEqual(['Equipo', 'Sede', 'Área'].sort())
  })

  for (const role of ['member', 'viewer']) {
    it(`@id:companies-73-17 a ${role} sees the tree with nobody's accesses and nothing to manage`, async () => {
      const { company } = await ownCompany()
      const tree = await seedNorthwind(company)
      await addMember(company, { roles: [{ role: 'admin', unitId: tree.sedeNorte.id }] })
      const reader = await addMember(company, { roles: [{ role }], name: 'Iván' })

      const units = await page(reader.token, company.slug)

      expect(units.items.map((row) => row.name).sort()).toEqual([...NAMES].sort())
      expect(units.scope).toEqual({ manageAnywhere: false, branch: null })
      for (const row of units.items) {
        expect(row).toMatchObject({ manage: false, manageInside: false })
        expect(row).not.toHaveProperty('admins')
        expect(row).not.toHaveProperty('hasAdmin')
        expect(row).not.toHaveProperty('people')
      }
    })
  }

  it('@id:companies-73-18 an admin of Sede Norte manages inside it and sees only its accesses', async () => {
    const { company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
      name: 'Bea',
    })

    const units = await page(branchAdmin.token, company.slug)

    expect(units.scope).toEqual({
      manageAnywhere: false,
      branch: { id: tree.sedeNorte.id, name: 'Sede Norte' },
    })
    expect(rowNamed(units, 'Sede Norte')).toMatchObject({
      manage: false,
      manageInside: true,
      admins: [{ name: 'Bea' }],
    })
    expect(rowNamed(units, 'Almacén Norte')).toMatchObject({ manage: true, manageInside: true })
    expect(rowNamed(units, 'Oficina Norte')).toHaveProperty('people')
    for (const name of ['Northwind Logistics', 'Sede Sur', 'Almacén Sur', 'Finanzas']) {
      const row = rowNamed(units, name)
      expect(row).toMatchObject({ manage: false, manageInside: false })
      expect(row).not.toHaveProperty('admins')
      expect(row).not.toHaveProperty('people')
    }
  })

  it('@id:companies-73-19 the list holds only the units of its own company', async () => {
    const northwind = await ownCompany()
    await seedNorthwind(northwind.company)
    const contoso = await ownCompany('Contoso')
    await insertUnit(contoso.company, {
      name: 'Contoso Norte',
      kind: 'Sede',
      parent: rootOf(contoso.company),
    })

    const units = await page(northwind.owner.token, northwind.company.slug)

    expect(units.items.map((row) => row.name)).not.toContain('Contoso Norte')
    expect(units.items.map((row) => row.name)).not.toContain('Contoso')
    expect(units.items).toHaveLength(7)
  })

  it('@id:companies-73-19 a stranger gets the 404 of a company that does not exist', async () => {
    const { owner, company } = await ownCompany()
    const stranger = await ownCompany('Contoso')

    const foreign = await unitsApi(stranger.owner.token, company.slug).list()

    expect(foreign.status).toBe(404)
    // The owner's own request answers, so the 404 above is the stranger's.
    expect((await unitsApi(owner.token, company.slug).list()).status).toBe(200)
  })
})
