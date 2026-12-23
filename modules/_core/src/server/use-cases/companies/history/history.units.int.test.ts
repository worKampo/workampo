import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units/units.shard.test-support'
import type { Company, UnitRow } from '../units/units.test-support'
import {
  actionsOf,
  northwind,
  onlyEntry,
  unitEntries,
  unitNames,
  whileFailing,
} from './history.test-support'

// Ticket #75, E1 and E8: creating, renaming, changing the kind of and reactivating a unit each leave their entry,
// written with the change: both are saved or neither is.

const nameOf = async (company: Company, id: string) =>
  (await shardUnits(company)).find((unit) => unit.id === id)?.name

describe('the entry of a change to a unit', () => {
  it('@id:companies-75-1 a rename leaves who, which unit, both names and the units above it', async () => {
    const { company, tree, luis, units } = await northwind()

    const response = await units.update(tree.almacenNorte.id, { name: 'Almacén Norte 2' })

    expect(response.status).toBe(200)
    const entries = await unitEntries(company)
    expect(entries).toHaveLength(1)
    const entry = onlyEntry(entries, 'core.units.renamed')
    expect(entry).toMatchObject({
      tenant_id: company.id,
      actor_id: luis.userId,
      target_type: 'unit',
      target_id: tree.almacenNorte.id,
      changes: [{ field: 'name', type: 'text', before: 'Almacén Norte', after: 'Almacén Norte 2' }],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({
      direct: ['Almacén Norte 2'],
      above: [company.name, 'Sede Norte'],
    })
    expect(new Date(entry.created_at).toISOString()).toBe(entry.created_at)
    for (const unit of entry.units) expect(unit.created_at).toBe(entry.created_at)
  })

  it('@id:companies-75-1 a rename the database fails leaves no entry, and one that works leaves one', async () => {
    const { company, tree, units } = await northwind()
    const rename = () => units.update(tree.almacenNorte.id, { name: 'Almacén Norte 2' })

    await whileFailing(
      { write: 'UPDATE ON core_units', when: `NEW.id = '${tree.almacenNorte.id}'` },
      async () => {
        expect((await rename()).status).toBeGreaterThanOrEqual(500)
      },
    )

    expect(await unitEntries(company)).toEqual([])
    expect((await rename()).status).toBe(200)
    expect(await unitEntries(company)).toHaveLength(1)
  })

  it('@id:companies-75-1 when the entry cannot be saved, the change is not saved either', async () => {
    const { company, tree, units } = await northwind()

    await whileFailing(
      { write: 'INSERT ON core_audit_events', when: `NEW.tenant_id = '${company.id}'` },
      async () => {
        const response = await units.update(tree.almacenNorte.id, { name: 'Almacén Norte 2' })
        expect(response.status).toBeGreaterThanOrEqual(500)
      },
    )

    expect(await nameOf(company, tree.almacenNorte.id)).toBe('Almacén Norte')
  })

  it('@id:companies-75-1 when the units of the entry cannot be saved, neither the change nor the entry is', async () => {
    const { company, tree, units } = await northwind()
    const rename = () => units.update(tree.almacenNorte.id, { name: 'Almacén Norte 2' })

    await whileFailing(
      { write: 'INSERT ON core_audit_event_units', when: `NEW.tenant_id = '${company.id}'` },
      async () => {
        expect((await rename()).status).toBeGreaterThanOrEqual(500)
      },
    )

    expect(await nameOf(company, tree.almacenNorte.id)).toBe('Almacén Norte')
    expect(await unitEntries(company)).toEqual([])
    expect((await rename()).status).toBe(200)
    expect(await unitEntries(company)).toHaveLength(1)
  })

  it('@id:companies-75-2 renaming a deactivated unit and reactivating it leave an entry each', async () => {
    const { company, tree, luis, units, activation } = await northwind()
    expect((await activation.deactivate(tree.almacenSur.id)).status).toBe(200)

    expect((await units.update(tree.almacenSur.id, { name: 'Almacén Sur 2' })).status).toBe(200)
    expect((await activation.reactivate(tree.almacenSur.id)).status).toBe(200)

    const entries = await unitEntries(company)
    expect(actionsOf(entries)).toEqual([
      'core.units.deactivated',
      'core.units.reactivated',
      'core.units.renamed',
    ])
    expect(onlyEntry(entries, 'core.units.renamed').changes).toEqual([
      { field: 'name', type: 'text', before: 'Almacén Sur', after: 'Almacén Sur 2' },
    ])
    const reactivated = onlyEntry(entries, 'core.units.reactivated')
    expect(reactivated).toMatchObject({
      actor_id: luis.userId,
      target_type: 'unit',
      target_id: tree.almacenSur.id,
      changes: [{ field: 'status', type: 'status', before: 'inactive', after: 'active' }],
      consequences: [],
    })
    expect(unitNames(reactivated)).toEqual({
      direct: ['Almacén Sur 2'],
      above: [company.name, 'Sede Sur'],
    })
  })

  it('@id:companies-75-2 creating a unit leaves its name, its kind and its place', async () => {
    const { company, tree, luis, units } = await northwind()

    const response = await units.create({
      parentId: tree.sedeNorte.id,
      name: 'Almacén Este',
      kind: 'Área',
    })

    expect(response.status).toBe(201)
    const { id } = await response.json<UnitRow>()
    const entries = await unitEntries(company)
    expect(entries).toHaveLength(1)
    const entry = onlyEntry(entries, 'core.units.created')
    expect(entry).toMatchObject({
      actor_id: luis.userId,
      target_type: 'unit',
      target_id: id,
      changes: [
        { field: 'name', type: 'text', before: null, after: 'Almacén Este' },
        { field: 'kind', type: 'text', before: null, after: 'Área' },
        { field: 'parent', type: 'unit', before: null, after: tree.sedeNorte.id },
      ],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({
      direct: ['Almacén Este'],
      above: [company.name, 'Sede Norte'],
    })
  })

  it('@id:companies-75-2 changing the kind leaves the kind before and after', async () => {
    const { company, tree, luis, units } = await northwind()

    expect((await units.update(tree.finanzas.id, { kind: 'Departamento' })).status).toBe(200)

    const entries = await unitEntries(company)
    expect(entries).toHaveLength(1)
    const entry = onlyEntry(entries, 'core.units.kind_changed')
    expect(entry).toMatchObject({
      actor_id: luis.userId,
      target_type: 'unit',
      target_id: tree.finanzas.id,
      changes: [{ field: 'kind', type: 'text', before: 'Equipo', after: 'Departamento' }],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({ direct: ['Finanzas'], above: [company.name] })
  })
})
