import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { insertUnit } from '../units/units.test-support'
import { northwind, onlyEntry, unitEntries } from './history.test-support'

// Ticket #646: each row of an entry keeps the path of its unit as the change leaves it, in the format of
// `core_units.path`.

// The stored path of each unit of an entry, by unit id.
async function storedPaths(eventId: string) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT unit_id, unit_path FROM core_audit_event_units WHERE event_id = ?',
  )
    .bind(eventId)
    .all<{ unit_id: string; unit_path: string | null }>()

  return Object.fromEntries(results.map((row) => [row.unit_id, row.unit_path]))
}

// The path through these units, from the root down.
const pathOf = (...units: { id: string }[]) => units.map((unit) => `${unit.id}/`).join('')

describe('the path stored with each unit of an entry', () => {
  it('@id:companies-646-1 a rename stores it for the unit and for all above it', async () => {
    const { company, tree, units } = await northwind()
    const { root, sedeNorte, almacenNorte } = tree

    const response = await units.update(almacenNorte.id, { name: 'Almacén 2' })

    expect(response.status).toBe(200)
    const { id } = onlyEntry(await unitEntries(company), 'core.units.renamed')
    expect(await storedPaths(id)).toEqual({
      [root.id]: pathOf(root),
      [sedeNorte.id]: pathOf(root, sedeNorte),
      [almacenNorte.id]: pathOf(root, sedeNorte, almacenNorte),
    })
  })

  it('@id:companies-646-1 a creation stores it, the new unit included', async () => {
    const { company, tree, units } = await northwind()
    const { root, sedeNorte } = tree

    const response = await units.create({ parentId: sedeNorte.id, name: 'Muelle', kind: 'Zona' })

    expect(response.status).toBe(201)
    const created = await response.json<{ id: string }>()
    const { id } = onlyEntry(await unitEntries(company), 'core.units.created')
    expect(await storedPaths(id)).toEqual({
      [root.id]: pathOf(root),
      [sedeNorte.id]: pathOf(root, sedeNorte),
      [created.id]: pathOf(root, sedeNorte, created),
    })
  })

  it('@id:companies-646-2 deactivating a branch stores one for every unit it turns off', async () => {
    const { company, tree, activation } = await northwind()
    const { root, sedeNorte, almacenNorte, oficinaNorte } = tree
    const pasillo = await insertUnit(company, {
      name: 'Pasillo',
      kind: 'Zona',
      parent: almacenNorte,
    })

    expect((await activation.deactivate(sedeNorte.id)).status).toBe(200)

    const { id } = onlyEntry(await unitEntries(company), 'core.units.deactivated')
    expect(await storedPaths(id)).toEqual({
      [root.id]: pathOf(root),
      [sedeNorte.id]: pathOf(root, sedeNorte),
      [almacenNorte.id]: pathOf(root, sedeNorte, almacenNorte),
      [oficinaNorte.id]: pathOf(root, sedeNorte, oficinaNorte),
      [pasillo.id]: pathOf(root, sedeNorte, almacenNorte, pasillo),
    })
  })

  it('@id:companies-646-3 a move stores the destination, and each place above as it is', async () => {
    const { company, tree, units } = await northwind()
    const { root, sedeNorte, sedeSur, almacenNorte } = tree

    expect((await units.move(almacenNorte.id, sedeSur.id)).status).toBe(200)

    const { id } = onlyEntry(await unitEntries(company), 'core.units.moved')
    expect(await storedPaths(id)).toEqual({
      [root.id]: pathOf(root),
      [sedeNorte.id]: pathOf(root, sedeNorte),
      [sedeSur.id]: pathOf(root, sedeSur),
      [almacenNorte.id]: pathOf(root, sedeSur, almacenNorte),
    })
  })

  it('@id:companies-646-1 two companies each keep the paths of their own units', async () => {
    const companies = [await northwind(), await northwind()]

    for (const { company, tree, units } of companies) {
      const { root, sedeSur } = tree
      expect((await units.update(sedeSur.id, { name: 'Sede Este' })).status).toBe(200)

      const { id } = onlyEntry(await unitEntries(company), 'core.units.renamed')
      expect(await storedPaths(id)).toEqual({
        [root.id]: pathOf(root),
        [sedeSur.id]: pathOf(root, sedeSur),
      })
    }
  })
})
