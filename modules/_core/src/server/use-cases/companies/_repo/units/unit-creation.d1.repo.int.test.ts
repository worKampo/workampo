import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { byUser, expectConsistentTree, shardUnits } from '../../units/units.shard.test-support'
import { insertUnit, ownCompany, rootOf, seedNorthwind } from '../../units/units.test-support'
import { unitCreationRepo } from './unit-creation.d1.repo'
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

const repo = () => unitCreationRepo(env, SHARD)

async function northwind() {
  const { owner, company } = await ownCompany()

  return { owner, company, tree: await seedNorthwind(company) }
}

describe('unitCreationRepo.create', () => {
  it('@id:companies-73-3 creates an active unit under the parent with its own code', async () => {
    const { owner, company, tree } = await northwind()
    const units = await repo()

    const [este, oeste] = (
      await Promise.all(
        ['Almacén Este', 'Almacén Oeste'].map((name) =>
          units.create({
            tenantId: company.id,
            parent: tree.sedeNorte,
            name,
            kind: 'Área',
            at: AT,
            by: byUser(owner.userId),
          }),
        ),
      )
    ).map((created) => (created.ok ? created.unit : undefined))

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
    await (await unitPlacementRepo(env, SHARD)).move({
      tenantId: company.id,
      unit: lined(tree.sedeNorte),
      target: tree.sedeSur,
      consequences: [],
      at: AT,
      by: byUser(owner.userId),
    })
    const before = await shardUnits(company)
    const create = (parent: { id: string; path: string }) =>
      units.create({
        tenantId: company.id,
        parent,
        name: 'Nueva',
        kind: 'Área',
        at: AT,
        by: byUser(owner.userId),
      })

    expect(await Promise.all([create(off), create(tree.almacenNorte)])).toEqual([
      { ok: false, reason: 'parent' },
      { ok: false, reason: 'parent' },
    ])
    expect(await shardUnits(company)).toEqual(before)
  })

  it('@id:companies-73-4 a sibling with the name in another case, active or not, refuses the insert, and it says so', async () => {
    const { owner, company, tree } = await northwind()
    await insertUnit(company, { name: 'ALMACÉN ESTE', kind: 'Área', parent: tree.sedeNorte })
    await insertUnit(company, {
      name: 'Almacén Oeste',
      kind: 'Área',
      parent: tree.sedeNorte,
      isActive: false,
    })
    const units = await repo()
    const before = await shardUnits(company)
    const create = (parent: { id: string; path: string }, name: string) =>
      units.create({
        tenantId: company.id,
        parent,
        name,
        kind: 'Área',
        at: AT,
        by: byUser(owner.userId),
      })

    expect(
      await Promise.all([
        create(tree.sedeNorte, 'almacén este'),
        create(tree.sedeNorte, 'almacén oeste'),
      ]),
    ).toEqual([
      { ok: false, reason: 'name' },
      { ok: false, reason: 'name' },
    ])
    expect(await shardUnits(company)).toEqual(before)
    // The same name under another parent is free.
    expect(await create(tree.sedeSur, 'Almacén Este')).toMatchObject({ ok: true })
  })

  it('@id:companies-73-3 a key another unit of the company was created with refuses the insert, and it says so', async () => {
    const { owner, company, tree } = await northwind()
    const units = await repo()
    const create = (parent: { id: string; path: string }, name: string) =>
      units.create({
        tenantId: company.id,
        parent,
        name,
        kind: 'Área',
        at: AT,
        by: byUser(owner.userId),
        request: { idempotencyKey: 'key-1', bodyHash: 'hash' },
      })

    expect(await create(tree.sedeNorte, 'Almacén Este')).toMatchObject({ ok: true })
    expect(await create(tree.sedeSur, 'Almacén Oeste')).toEqual({ ok: false, reason: 'key' })
  })
})
