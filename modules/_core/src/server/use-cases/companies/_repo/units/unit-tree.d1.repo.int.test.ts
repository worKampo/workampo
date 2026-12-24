import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { byUser, shardUnits } from '../../units/units.shard.test-support'
import { insertUnit, ownCompany, rootOf, seedNorthwind } from '../../units/units.test-support'
import { unitPlacementRepo } from './unit-placement.d1.repo'
import { unitTreeRepo } from './unit-tree.d1.repo'

// Ticket #73: the reads of the company's tree of units, and the name and kind of a unit, which write
// nothing when nothing changes (E1, E6, E8).

// The unit with the units on at or above it, as the move reads them: every unit of these trees is on, so
// the ids along its path.
const lined = (place: { id: string; path: string }) => ({
  ...place,
  unitOn: place.path.split('/').filter(Boolean),
})

const SHARD = 'shard-1'
const AT = '2026-12-21T00:00:00.000Z'

const repo = () => unitTreeRepo(env, SHARD)

async function northwind() {
  const { owner, company } = await ownCompany()

  return { owner, company, tree: await seedNorthwind(company) }
}

describe('unitTreeRepo.list', () => {
  it('@id:companies-73-1 gives every unit of the company, root first, and the children of a unit', async () => {
    const { company, tree } = await northwind()
    const other = await northwind()
    const units = await repo()

    const all = await units.list(company.id)
    const children = await units.children({ tenantId: company.id, parentId: tree.sedeNorte.id })

    expect(all).toHaveLength(7)
    expect(all[0]).toMatchObject({ id: company.id, parentId: null, kind: 'company', altKey: null })
    expect(all.some((unit) => unit.id === other.tree.sedeNorte.id)).toBe(false)
    expect(children.map(({ name }) => name).sort()).toEqual(['Almacén Norte', 'Oficina Norte'])
    expect(await units.find({ tenantId: company.id, id: other.tree.sedeNorte.id })).toBeUndefined()
  })
})

// Whether an update wrote: it answers the entries it left in the history, none when it wrote nothing.
const written = async (entries: Promise<{ id: string; action: string }[]>) =>
  (await entries).length > 0

describe('unitTreeRepo.update', () => {
  it('@id:companies-73-6 writes the name or the kind only when it changes, never on the root', async () => {
    const { owner, company, tree } = await northwind()
    const units = await repo()
    const update = (unit: { id: string; path: string }, change: { name?: string; kind?: string }) =>
      written(
        units.update({ tenantId: company.id, unit, ...change, at: AT, by: byUser(owner.userId) }),
      )

    expect(
      await Promise.all([
        update(tree.sedeNorte, { name: 'Sede Norte' }),
        update(tree.sedeSur, { kind: 'Sede' }),
        update(tree.finanzas, {}),
        update(rootOf(company), { name: 'Otra' }),
      ]),
    ).toEqual([false, false, false, false])
    expect((await shardUnits(company)).some((unit) => unit.updated_at === AT)).toBe(false)

    expect(await update(tree.sedeNorte, { name: 'sede norte' })).toBe(true)
    expect(await update(tree.finanzas, { kind: 'Departamento' })).toBe(true)
    expect(await units.find({ tenantId: company.id, id: tree.finanzas.id })).toMatchObject({
      name: 'Finanzas',
      kind: 'Departamento',
    })
    expect(await units.kindsInUse(company.id)).toEqual(['Departamento', 'Sede', 'Área'])
  })
})

describe('unitTreeRepo.update guards', () => {
  it('@id:companies-73-4 a rename to a sibling’s name, active or not and in another case, writes nothing; under another parent it writes', async () => {
    const { owner, company, tree } = await northwind()
    await insertUnit(company, {
      name: 'Cerrada',
      kind: 'Sede',
      parent: rootOf(company),
      isActive: false,
    })
    const units = await repo()
    const update = (unit: { id: string; path: string }, name: string) =>
      written(units.update({ tenantId: company.id, unit, name, at: AT, by: byUser(owner.userId) }))
    const before = await shardUnits(company)

    expect(
      await Promise.all([
        update(tree.almacenNorte, 'OFICINA NORTE'),
        update(tree.finanzas, 'cerrada'),
      ]),
    ).toEqual([false, false])
    expect(await shardUnits(company)).toEqual(before)

    // Finanzas takes the name under the root, so the key it writes refuses the next sibling.
    expect(await update(tree.finanzas, 'Oficina Norte')).toBe(true)
    expect(await update(tree.sedeSur, 'oficina norte')).toBe(false)
  })

  it('@id:companies-73-6 writes nothing once the unit left the path it was read at', async () => {
    const { owner, company, tree } = await northwind()
    const units = await repo()
    await (await unitPlacementRepo(env, SHARD)).move({
      tenantId: company.id,
      unit: lined(tree.sedeNorte),
      target: tree.sedeSur,
      consequences: [],
      at: AT,
      by: byUser(owner.userId),
    })
    const update = (path: string) =>
      written(
        units.update({
          tenantId: company.id,
          unit: { id: tree.almacenNorte.id, path },
          name: 'Almacén Central',
          at: AT,
          by: byUser(owner.userId),
        }),
      )

    expect(await update(tree.almacenNorte.path)).toBe(false)
    expect(await update(`${tree.sedeSur.path}${tree.sedeNorte.id}/${tree.almacenNorte.id}/`)).toBe(
      true,
    )
  })
})
