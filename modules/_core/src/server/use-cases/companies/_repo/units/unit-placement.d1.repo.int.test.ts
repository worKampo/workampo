import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { byUser, expectConsistentTree, shardUnits } from '../../units/units.shard.test-support'
import { insertUnit, ownCompany, rootOf, seedNorthwind } from '../../units/units.test-support'
import { unitPlacementRepo } from './unit-placement.d1.repo'
import { unitTreeRepo } from './unit-tree.d1.repo'

// Ticket #73: the shard writes of the units feature check what they read inside their own statements, so a
// concurrent change makes them write nothing instead of leaving a cycle or a stale path (E11, E12).

// The unit with the units on at or above it, as the move reads them: every unit of these trees is on, so
// the ids along its path.
const lined = (place: { id: string; path: string }) => ({
  ...place,
  unitOn: place.path.split('/').filter(Boolean),
})

const SHARD = 'shard-1'
const AT = '2026-12-21T00:00:00.000Z'
const ROUNDS = 5

const repo = () => unitPlacementRepo(env, SHARD)

async function northwind() {
  const { owner, company } = await ownCompany()

  return { owner, company, tree: await seedNorthwind(company) }
}

describe('unitPlacementRepo.move', () => {
  it('@id:companies-73-10 moves the unit under the target and its branch with it', async () => {
    const { owner, company, tree } = await northwind()

    const moved = await (await repo()).move({
      tenantId: company.id,
      unit: lined(tree.sedeNorte),
      target: tree.sedeSur,
      consequences: [],
      at: AT,
      by: byUser(owner.userId),
    })

    expect(moved).toBe(true)
    const units = await shardUnits(company)
    expectConsistentTree(units)
    const byId = new Map(units.map((unit) => [unit.id, unit]))
    expect(byId.get(tree.sedeNorte.id)?.parent_id).toBe(tree.sedeSur.id)
    expect(byId.get(tree.almacenNorte.id)?.path).toBe(
      `${tree.sedeSur.path}${tree.sedeNorte.id}/${tree.almacenNorte.id}/`,
    )
    expect(byId.get(tree.almacenNorte.id)?.updated_at).toBe(AT)
    // Nothing outside the branch is written.
    expect(byId.get(tree.finanzas.id)?.updated_at).not.toBe(AT)
    expect(byId.get(tree.almacenSur.id)?.updated_at).not.toBe(AT)
  })

  it('@id:companies-73-11 two crossed moves at once: one applies, the other writes nothing, no cycle', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { owner, company, tree } = await northwind()
      const [first, second] = [await repo(), await repo()]

      const applied = await Promise.all([
        first.move({
          tenantId: company.id,
          unit: lined(tree.sedeNorte),
          target: tree.sedeSur,
          consequences: [],
          at: AT,
          by: byUser(owner.userId),
        }),
        second.move({
          tenantId: company.id,
          unit: lined(tree.sedeSur),
          target: tree.sedeNorte,
          consequences: [],
          at: AT,
          by: byUser(owner.userId),
        }),
      ])

      expect(applied.filter(Boolean)).toHaveLength(1)
      const units = await shardUnits(company)
      expectConsistentTree(units)
      const parentOf = (id: string) => units.find((unit) => unit.id === id)?.parent_id
      expect(parentOf(tree.sedeNorte.id) === tree.sedeSur.id).toBe(applied[0])
      expect(parentOf(tree.sedeSur.id) === tree.sedeNorte.id).toBe(applied[1])
    }
  })

  it('@id:companies-73-11 a move whose read path is stale writes nothing', async () => {
    const { owner, company, tree } = await northwind()
    const units = await repo()
    await units.move({
      tenantId: company.id,
      unit: lined(tree.sedeNorte),
      target: tree.sedeSur,
      consequences: [],
      at: AT,
      by: byUser(owner.userId),
    })
    const before = await shardUnits(company)

    // Almacén Norte's path and Sede Norte's were read before the first move.
    const staleUnit = await units.move({
      tenantId: company.id,
      unit: lined(tree.almacenNorte),
      target: tree.finanzas,
      consequences: [],
      at: '2026-12-22T00:00:00.000Z',
      by: byUser(owner.userId),
    })
    const staleTarget = await units.move({
      tenantId: company.id,
      unit: lined(tree.finanzas),
      target: tree.sedeNorte,
      consequences: [],
      at: '2026-12-22T00:00:00.000Z',
      by: byUser(owner.userId),
    })

    expect([staleUnit, staleTarget]).toEqual([false, false])
    expect(await shardUnits(company)).toEqual(before)
  })

  it('@id:companies-73-12 a move into its own branch, into an inactive unit or to the same place writes nothing', async () => {
    const { owner, company, tree } = await northwind()
    const off = await insertUnit(company, {
      name: 'Cerrada',
      kind: 'Sede',
      parent: rootOf(company),
      isActive: false,
    })
    const units = await repo()
    const before = await shardUnits(company)
    const move = (unit: { id: string; path: string }, target: { id: string; path: string }) =>
      units.move({
        tenantId: company.id,
        unit: lined(unit),
        target,
        consequences: [],
        at: AT,
        by: byUser(owner.userId),
      })

    expect(
      await Promise.all([
        move(tree.sedeNorte, tree.almacenNorte),
        move(tree.sedeNorte, tree.sedeNorte),
        move(tree.finanzas, off),
        move(tree.almacenNorte, tree.sedeNorte),
      ]),
    ).toEqual([false, false, false, false])
    expect(await shardUnits(company)).toEqual(before)
  })

  it('@id:companies-73-16 the root is never moved', async () => {
    const { owner, company, tree } = await northwind()
    const before = await shardUnits(company)

    const moved = await (await repo()).move({
      tenantId: company.id,
      unit: lined(rootOf(company)),
      target: tree.finanzas,
      consequences: [],
      at: AT,
      by: byUser(owner.userId),
    })

    expect(moved).toBe(false)
    expect(await shardUnits(company)).toEqual(before)
  })

  it('@id:companies-73-19 a unit of another company is neither moved nor a target, and its rows stay as they were', async () => {
    const { owner, company, tree } = await northwind()
    const other = await northwind()
    const before = await shardUnits(other.company)
    const units = await repo()

    const moved = await Promise.all([
      units.move({
        tenantId: company.id,
        unit: lined(other.tree.sedeNorte),
        target: other.tree.sedeSur,
        consequences: [],
        at: AT,
        by: byUser(owner.userId),
      }),
      units.move({
        tenantId: company.id,
        unit: lined(tree.finanzas),
        target: other.tree.sedeSur,
        consequences: [],
        at: AT,
        by: byUser(owner.userId),
      }),
    ])

    expect(moved).toEqual([false, false])
    expect(await shardUnits(other.company)).toEqual(before)
  })
})

describe('unitPlacementRepo names among siblings', () => {
  it('@id:companies-73-12 a move next to a sibling with the unit’s name, in another case, writes nothing', async () => {
    const { owner, company, tree } = await northwind()
    await insertUnit(company, { name: 'almacén norte', kind: 'Área', parent: tree.sedeSur })
    const before = await shardUnits(company)

    const moved = await (await repo()).move({
      tenantId: company.id,
      unit: lined(tree.almacenNorte),
      target: tree.sedeSur,
      consequences: [],
      at: AT,
      by: byUser(owner.userId),
    })

    expect(moved).toBe(false)
    expect(await shardUnits(company)).toEqual(before)
  })

  it('@id:companies-73-12 the move reads the name from the row: a rename since the read refuses it', async () => {
    const { owner, company, tree } = await northwind()
    const units = await repo()
    const move = (unit: { id: string; path: string }) =>
      units.move({
        tenantId: company.id,
        unit: lined(unit),
        target: tree.sedeSur,
        consequences: [],
        at: AT,
        by: byUser(owner.userId),
      })
    // Renamed after the move read it as Almacén Norte.
    await (await unitTreeRepo(env, SHARD)).update({
      tenantId: company.id,
      unit: lined(tree.almacenNorte),
      name: 'ALMACÉN SUR',
      at: AT,
      by: byUser(owner.userId),
    })

    expect(await move(tree.almacenNorte)).toBe(false)
    expect(await move(tree.oficinaNorte)).toBe(true)
  })
})
