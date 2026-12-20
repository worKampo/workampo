import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../../units/units.shard.test-support'
import { ownCompany, seedNorthwind } from '../../units/units.test-support'
import { unitTreeRepo } from './unit-tree.d1.repo'

// Ticket #73: the reads of the company's tree of units, and the name and kind of a unit, which write
// nothing when nothing changes (E1, E6, E8).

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

describe('unitTreeRepo.update', () => {
  it('@id:companies-73-6 writes the name or the kind only when it changes, never on the root', async () => {
    const { owner, company, tree } = await northwind()
    const units = await repo()
    const update = (id: string, change: { name?: string; kind?: string }) =>
      units.update({ tenantId: company.id, id, ...change, at: AT, by: owner.userId })

    expect(
      await Promise.all([
        update(tree.sedeNorte.id, { name: 'Sede Norte' }),
        update(tree.sedeSur.id, { kind: 'Sede' }),
        update(tree.finanzas.id, {}),
        update(company.id, { name: 'Otra' }),
      ]),
    ).toEqual([false, false, false, false])
    expect((await shardUnits(company)).some((unit) => unit.updated_at === AT)).toBe(false)

    expect(await update(tree.sedeNorte.id, { name: 'sede norte' })).toBe(true)
    expect(await update(tree.finanzas.id, { kind: 'Departamento' })).toBe(true)
    expect(await units.find({ tenantId: company.id, id: tree.finanzas.id })).toMatchObject({
      name: 'Finanzas',
      kind: 'Departamento',
    })
    expect(await units.kindsInUse(company.id)).toEqual(['Departamento', 'Sede', 'Área'])
  })
})
