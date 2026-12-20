import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { expectConsistentTree, shardUnits } from '../../units/units.shard.test-support'
import { insertUnit, ownCompany, rootOf, seedNorthwind } from '../../units/units.test-support'
import { unitPlacementRepo } from './unit-placement.d1.repo'
import { unitTreeRepo } from './unit-tree.d1.repo'

// Ticket #73: the shard writes of the units feature check what they read inside their own statements, so a
// concurrent change makes them write nothing instead of leaving a cycle or a stale path (E11, E12).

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
      unit: tree.sedeNorte,
      target: tree.sedeSur,
      at: AT,
      by: owner.userId,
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
          unit: tree.sedeNorte,
          target: tree.sedeSur,
          at: AT,
          by: owner.userId,
        }),
        second.move({
          tenantId: company.id,
          unit: tree.sedeSur,
          target: tree.sedeNorte,
          at: AT,
          by: owner.userId,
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
      unit: tree.sedeNorte,
      target: tree.sedeSur,
      at: AT,
      by: owner.userId,
    })
    const before = await shardUnits(company)

    // Almacén Norte's path and Sede Norte's were read before the first move.
    const staleUnit = await units.move({
      tenantId: company.id,
      unit: tree.almacenNorte,
      target: tree.finanzas,
      at: '2026-12-22T00:00:00.000Z',
      by: owner.userId,
    })
    const staleTarget = await units.move({
      tenantId: company.id,
      unit: tree.finanzas,
      target: tree.sedeNorte,
      at: '2026-12-22T00:00:00.000Z',
      by: owner.userId,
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
      units.move({ tenantId: company.id, unit, target, at: AT, by: owner.userId })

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
      unit: rootOf(company),
      target: tree.finanzas,
      at: AT,
      by: owner.userId,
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
        unit: other.tree.sedeNorte,
        target: other.tree.sedeSur,
        at: AT,
        by: owner.userId,
      }),
      units.move({
        tenantId: company.id,
        unit: tree.finanzas,
        target: other.tree.sedeSur,
        at: AT,
        by: owner.userId,
      }),
    ])

    expect(moved).toEqual([false, false])
    expect(await shardUnits(other.company)).toEqual(before)
  })
})

describe('unitPlacementRepo.create', () => {
  it('@id:companies-73-3 creates an active unit under the parent with its own code', async () => {
    const { owner, company, tree } = await northwind()
    const units = await repo()

    const [este, oeste] = await Promise.all(
      ['Almacén Este', 'Almacén Oeste'].map((name) =>
        units.create({
          tenantId: company.id,
          parent: tree.sedeNorte,
          name,
          kind: 'Área',
          at: AT,
          by: owner.userId,
        }),
      ),
    )

    expect(este).toMatchObject({
      parentId: tree.sedeNorte.id,
      name: 'Almacén Este',
      kind: 'Área',
      isActive: true,
      path: `${tree.sedeNorte.path}${este?.id}/`,
    })
    expect(este?.altKey).toMatch(/^[A-Z]{3}-[0-9]{4}$/)
    expect(este?.altKey).not.toBe(oeste?.altKey)
    expect(
      await (await unitTreeRepo(env, SHARD)).find({ tenantId: company.id, id: este?.id ?? '' }),
    ).toEqual(este)
    expectConsistentTree(await shardUnits(company))
  })

  it('@id:companies-73-12 creates nothing under an inactive parent or one that moved since it was read', async () => {
    const { owner, company, tree } = await northwind()
    const off = await insertUnit(company, {
      name: 'Cerrada',
      kind: 'Sede',
      parent: rootOf(company),
      isActive: false,
    })
    const units = await repo()
    await units.move({
      tenantId: company.id,
      unit: tree.sedeNorte,
      target: tree.sedeSur,
      at: AT,
      by: owner.userId,
    })
    const before = await shardUnits(company)
    const create = (parent: { id: string; path: string }) =>
      units.create({
        tenantId: company.id,
        parent,
        name: 'Nueva',
        kind: 'Área',
        at: AT,
        by: owner.userId,
      })

    expect(await Promise.all([create(off), create(tree.almacenNorte)])).toEqual([null, null])
    expect(await shardUnits(company)).toEqual(before)
  })
})
