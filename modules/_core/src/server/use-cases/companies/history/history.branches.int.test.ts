import { describe, expect, it } from 'vitest'
import { addMember, insertUnit } from '../units/units.test-support'
import { northwind, onlyEntry, unitEntries, unitNames } from './history.test-support'

// Ticket #75: moving, deactivating and reactivating a branch. The entry keeps every unit it touches, with those above
// each one, and who gained or lost their access, by user id: what the dialog showed before confirming.

describe('the entry of a move', () => {
  it.fails('@id:companies-75-4 it touches the unit, both places and all above them, and no other unit', async () => {
    const { company, tree, luis, units } = await northwind()
    await insertUnit(company, { name: 'Pasillo 1', kind: 'Zona', parent: tree.almacenNorte })

    expect((await units.move(tree.almacenNorte.id, tree.almacenSur.id)).status).toBe(200)

    const entries = await unitEntries(company)
    expect(entries).toHaveLength(1)
    const entry = onlyEntry(entries, 'core.units.moved')
    expect(entry).toMatchObject({
      actor_id: luis.userId,
      target_type: 'unit',
      target_id: tree.almacenNorte.id,
      changes: [
        { field: 'parent', type: 'unit', before: tree.sedeNorte.id, after: tree.almacenSur.id },
      ],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({
      direct: ['Almacén Norte'],
      above: ['Almacén Sur', company.name, 'Sede Norte', 'Sede Sur'],
    })
    expect(entry.units.map((unit) => unit.unit_id).sort()).toEqual(
      [tree.almacenNorte, tree.almacenSur, tree.root, tree.sedeNorte, tree.sedeSur]
        .map((unit) => unit.id)
        .sort(),
    )
  })

  it.fails('@id:companies-75-4 it keeps who loses and who gains the access, with their role', async () => {
    const { company, tree, units } = await northwind()
    const loses = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const gains = await addMember(company, { roles: [{ role: 'member', unitId: tree.sedeSur.id }] })
    // Through both places, or on the unit itself: nothing changes for them.
    await addMember(company, {
      roles: [
        { role: 'viewer', unitId: tree.sedeNorte.id },
        { role: 'viewer', unitId: tree.sedeSur.id },
      ],
    })
    await addMember(company, { roles: [{ role: 'member', unitId: tree.almacenNorte.id }] })

    expect((await units.move(tree.almacenNorte.id, tree.sedeSur.id)).status).toBe(200)

    const { consequences } = onlyEntry(await unitEntries(company), 'core.units.moved')
    expect(consequences).toHaveLength(2)
    expect(consequences).toEqual(
      expect.arrayContaining([
        { userId: loses.userId, effect: 'loses', roleKey: 'admin' },
        { userId: gains.userId, effect: 'gains', roleKey: 'member' },
      ]),
    )
  })
})

describe('the entries of deactivating and reactivating a branch', () => {
  // One person has an access only in Almacén Norte, another only in Sede Norte, and a third also in Sede Sur.
  async function northwindWithPeople() {
    const context = await northwind()
    const { company, tree } = context
    const inside = await addMember(company, {
      roles: [{ role: 'member', unitId: tree.almacenNorte.id }],
    })
    const onTop = await addMember(company, {
      roles: [{ role: 'viewer', unitId: tree.sedeNorte.id }],
    })
    await addMember(company, {
      roles: [
        { role: 'member', unitId: tree.sedeNorte.id },
        { role: 'member', unitId: tree.sedeSur.id },
      ],
    })

    return { ...context, inside, onTop }
  }

  it.fails('@id:companies-75-5 one entry touches every unit it turned off, and says who was left without access', async () => {
    const { company, tree, luis, activation, inside, onTop } = await northwindWithPeople()
    // Off since before: this deactivation does not turn it off.
    await insertUnit(company, {
      name: 'Archivo',
      kind: 'Área',
      parent: tree.sedeNorte,
      isActive: false,
    })

    expect((await activation.deactivate(tree.sedeNorte.id)).status).toBe(200)

    const entries = await unitEntries(company)
    expect(entries).toHaveLength(1)
    const entry = onlyEntry(entries, 'core.units.deactivated')
    expect(entry).toMatchObject({
      actor_id: luis.userId,
      target_type: 'unit',
      target_id: tree.sedeNorte.id,
      changes: [{ field: 'status', type: 'status', before: 'active', after: 'inactive' }],
    })
    expect(unitNames(entry)).toEqual({
      direct: ['Almacén Norte', 'Oficina Norte', 'Sede Norte'],
      above: [company.name],
    })
    expect(entry.consequences).toHaveLength(2)
    expect(entry.consequences).toEqual(
      expect.arrayContaining([
        { userId: inside.userId, effect: 'loses', roleKey: 'member' },
        { userId: onTop.userId, effect: 'loses', roleKey: 'viewer' },
      ]),
    )
  })

  it.fails('@id:companies-75-5 reactivating says who gets their only access back, not who is still without it', async () => {
    const { company, tree, activation, inside, onTop } = await northwindWithPeople()
    expect((await activation.deactivate(tree.sedeNorte.id)).status).toBe(200)

    expect((await activation.reactivate(tree.sedeNorte.id)).status).toBe(200)

    const first = onlyEntry(await unitEntries(company), 'core.units.reactivated')
    expect(first.consequences).toEqual([
      { userId: onTop.userId, effect: 'gains', roleKey: 'viewer' },
    ])
    expect(unitNames(first)).toEqual({ direct: ['Sede Norte'], above: [company.name] })

    expect((await activation.reactivate(tree.almacenNorte.id)).status).toBe(200)

    const second = (await unitEntries(company)).find(
      (entry) => entry.target_id === tree.almacenNorte.id,
    )
    expect(second?.consequences).toEqual([
      { userId: inside.userId, effect: 'gains', roleKey: 'member' },
    ])
  })
})
