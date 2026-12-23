import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units/units.shard.test-support'
import { insertUnit } from '../units/units.test-support'
import { actionsOf, northwind, unitEntries } from './history.test-support'

// Ticket #75, E12: an entry exists only if its change was written. Each test also makes a change that does count,
// so it cannot pass with a history that records nothing.

describe('what changes nothing leaves no entry', () => {
  it.fails('@id:companies-75-3 the name or the kind a unit already has', async () => {
    const { company, tree, units } = await northwind()
    const { id } = tree.almacenSur

    expect((await units.update(id, { name: 'Almacén Sur' })).status).toBe(200)
    expect((await units.update(id, { kind: 'Área' })).status).toBe(200)
    expect(await unitEntries(company)).toEqual([])

    // The kind stays: only the name counts.
    expect((await units.update(id, { name: 'Almacén Sur 2', kind: 'Área' })).status).toBe(200)
    expect(actionsOf(await unitEntries(company))).toEqual(['core.units.renamed'])
  })

  it.fails('@id:companies-75-3 a name a sibling holds, renaming or creating', async () => {
    const { company, tree, units } = await northwind()
    const twin = { parentId: tree.sedeNorte.id, name: 'Oficina Norte', kind: 'Área' }

    expect((await units.update(tree.almacenNorte.id, { name: 'Oficina Norte' })).status).toBe(409)
    expect((await units.create(twin)).status).toBe(409)
    expect(await unitEntries(company)).toEqual([])

    expect((await units.create({ ...twin, name: 'Oficina Este' })).status).toBe(201)
    expect(actionsOf(await unitEntries(company))).toEqual(['core.units.created'])
  })

  it.fails('@id:companies-75-3 a move that is refused: a cycle, the same place or an old preview', async () => {
    const { company, tree, units } = await northwind()

    expect((await units.move(tree.sedeNorte.id, tree.almacenNorte.id)).status).toBe(409)
    expect((await units.move(tree.sedeNorte.id, tree.root.id)).status).toBe(400)
    const stale = await units.moveWith(tree.almacenNorte.id, {
      parentId: tree.sedeSur.id,
      previewMark: '0'.repeat(64),
    })
    expect(stale.status).toBe(409)
    expect(await unitEntries(company)).toEqual([])

    expect((await units.move(tree.almacenNorte.id, tree.sedeSur.id)).status).toBe(200)
    expect(actionsOf(await unitEntries(company))).toEqual(['core.units.moved'])
  })

  it.fails('@id:companies-75-3 a deactivation with an old preview, and the one of a branch already off', async () => {
    const { company, tree, activation } = await northwind()

    const stale = await activation.deactivate(tree.sedeNorte.id, '0'.repeat(64))
    expect(stale.status).toBe(409)
    expect(await unitEntries(company)).toEqual([])

    for (let times = 0; times < 2; times++)
      expect((await activation.deactivate(tree.sedeNorte.id)).status).toBe(200)
    expect(actionsOf(await unitEntries(company))).toEqual(['core.units.deactivated'])
  })

  it.fails('@id:companies-75-3 reactivating a unit that is on, or one under a unit that is off', async () => {
    const { company, tree, activation } = await northwind()
    const off = await insertUnit(company, {
      name: 'Sede Este',
      kind: 'Sede',
      parent: tree.root,
      isActive: false,
    })
    const inside = await insertUnit(company, {
      name: 'Almacén Este',
      kind: 'Área',
      parent: off,
      isActive: false,
    })

    expect((await activation.reactivate(tree.sedeNorte.id)).status).toBe(200)
    expect((await activation.reactivate(inside.id)).status).toBe(409)
    expect(await unitEntries(company)).toEqual([])

    expect((await activation.reactivate(off.id)).status).toBe(200)
    expect(actionsOf(await unitEntries(company))).toEqual(['core.units.reactivated'])
  })

  it.fails('@id:companies-75-3 a creation repeated with its Idempotency-Key, one after another or at once', async () => {
    const { company, tree, units } = await northwind()
    const body = { parentId: tree.sedeNorte.id, name: 'Almacén Este', kind: 'Área' }
    const key = crypto.randomUUID()

    const answers = await Promise.all([units.create(body, key), units.create(body, key)])
    answers.push(await units.create(body, key))

    expect(answers.map((answer) => answer.status)).toEqual([201, 201, 201])
    expect(actionsOf(await unitEntries(company))).toEqual(['core.units.created'])
  })

  it.fails('@id:companies-75-3 the same change sent twice at once leaves one entry', async () => {
    const { company, tree, units, activation } = await northwind()
    const twice = (change: () => Promise<Response>) => Promise.all([change(), change()])

    await twice(() => units.update(tree.finanzas.id, { name: 'Finanzas 2' }))
    await twice(() => units.move(tree.almacenNorte.id, tree.sedeSur.id))
    await twice(() => activation.deactivate(tree.sedeSur.id))
    await twice(() => activation.reactivate(tree.sedeSur.id))

    expect(actionsOf(await unitEntries(company))).toEqual([
      'core.units.deactivated',
      'core.units.moved',
      'core.units.reactivated',
      'core.units.renamed',
    ])
  })

  it.fails('@id:companies-75-3 two renames at once never tell a change that did not happen', async () => {
    const { company, tree, units } = await northwind()
    const { id } = tree.finanzas

    const answers = await Promise.all(
      ['Finanzas A', 'Finanzas B'].map((name) => units.update(id, { name })),
    )

    const written = answers.filter((answer) => answer.status === 200)
    const changes = (await unitEntries(company)).flatMap((entry) => entry.changes)
    expect(changes).toHaveLength(written.length)
    // From the first name to the one that stays, each change starts where the one before it ended.
    let name: string | null = 'Finanzas'
    for (const _ of changes) {
      const next = changes.find((change) => change.before === name)
      expect(next, `the change from ${name}`).toBeDefined()
      name = next?.after ?? null
    }
    expect((await shardUnits(company)).find((unit) => unit.id === id)?.name).toBe(name)
  })
})
