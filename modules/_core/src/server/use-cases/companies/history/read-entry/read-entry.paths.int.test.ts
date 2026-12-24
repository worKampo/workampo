import { describe, expect, it } from 'vitest'
import { type Company, insertUnit, type Person } from '../../units/units.test-support'
import { entriesOf, northwind, onlyEntry } from '../history.test-support'
import { historyCall, insertEntry, minutesAgo } from '../list-history/list-history.test-support'

// Ticket #646: the record of an entry shows the path its units had when it was written, whatever the tree is today.

type Named = { id: string; name: string | null }
type EntryRecord = { changes: unknown[]; paths: Named[][] }
type By = { person: Person | { token: string }; company: Company }
type Moving = { move: (id: string, parentId: string) => Promise<Response> }

async function record({ person, company }: By, id: string) {
  const caller = { token: person.token, slug: company.slug }
  const response = await historyCall(caller, { path: `/${id}` })
  expect(response.status).toBe(200)

  return response.json<EntryRecord>()
}

// The paths by their names, in the order the record gives them.
const inOrder = ({ paths }: EntryRecord) =>
  paths.map((path) => path.map((unit) => unit.name).join(' › '))

// In a stable order, for the tests that are not about it.
const namesOf = (read: EntryRecord) => inOrder(read).sort()

async function moved(units: Moving, { id, to }: { id: string; to: string }) {
  expect((await units.move(id, to)).status).toBe(200)
}

// Northwind with «Sede Norte › Planta 1 › Almacén».
async function withPlanta() {
  const context = await northwind()
  const { company, tree } = context
  const planta = await insertUnit(company, {
    name: 'Planta 1',
    kind: 'Zona',
    parent: tree.sedeNorte,
  })
  const almacen = await insertUnit(company, { name: 'Almacén', kind: 'Área', parent: planta })

  return { ...context, planta, almacen }
}

describe('the path of a unit in the record of an entry', () => {
  it('@id:companies-646-1 is the one it had, after those above it change their order', async () => {
    const { company, tree, planta, almacen, units, owner } = await withPlanta()
    expect((await units.update(almacen.id, { name: 'Almacén Norte' })).status).toBe(200)
    const { id } = onlyEntry(await entriesOf(company.id), 'core.units.renamed')

    await moved(units, { id: planta.id, to: tree.root.id })
    await moved(units, { id: tree.sedeNorte.id, to: planta.id })

    expect(namesOf(await record({ person: owner, company }, id))).toEqual([
      'Sede Norte › Planta 1 › Almacén Norte',
    ])
  })

  it('@id:companies-646-2 is the one of each unit of an entry, after one of them moves', async () => {
    const { company, tree, activation, units, owner } = await northwind()
    expect((await activation.deactivate(tree.sedeNorte.id)).status).toBe(200)
    const { id } = onlyEntry(await entriesOf(company.id), 'core.units.deactivated')

    expect((await activation.reactivate(tree.sedeNorte.id)).status).toBe(200)
    expect((await activation.reactivate(tree.almacenNorte.id)).status).toBe(200)
    await moved(units, { id: tree.almacenNorte.id, to: tree.sedeSur.id })

    expect(namesOf(await record({ person: owner, company }, id))).toEqual([
      'Sede Norte',
      'Sede Norte › Almacén Norte',
      'Sede Norte › Oficina Norte',
    ])
  })

  it('@id:companies-646-2 keeps the units of an entry in the order they had, after one of them moves up', async () => {
    const { company, tree, activation, units, owner } = await northwind()
    expect((await activation.deactivate(tree.sedeNorte.id)).status).toBe(200)
    const { id } = onlyEntry(await entriesOf(company.id), 'core.units.deactivated')

    expect((await activation.reactivate(tree.sedeNorte.id)).status).toBe(200)
    expect((await activation.reactivate(tree.oficinaNorte.id)).status).toBe(200)
    // Today it is less deep than «Almacén Norte», which was beside it.
    await moved(units, { id: tree.oficinaNorte.id, to: tree.root.id })

    expect(inOrder(await record({ person: owner, company }, id))).toEqual([
      'Sede Norte',
      'Sede Norte › Almacén Norte',
      'Sede Norte › Oficina Norte',
    ])
  })

  it('@id:companies-646-3 is the destination for a move, whose change says where it came from', async () => {
    const { company, tree, units, owner } = await northwind()
    await moved(units, { id: tree.almacenNorte.id, to: tree.sedeSur.id })
    const { id } = onlyEntry(await entriesOf(company.id), 'core.units.moved')

    const read = await record({ person: owner, company }, id)

    expect(namesOf(read)).toEqual(['Sede Sur › Almacén Norte'])
    expect(read.changes).toEqual([
      expect.objectContaining({
        field: 'parent',
        before: expect.objectContaining({ id: tree.sedeNorte.id, name: 'Sede Norte' }),
      }),
    ])
  })

  it('@id:companies-646-3 stays the destination when the old branch ends up above the new one', async () => {
    const { company, tree, units, owner } = await northwind()
    await moved(units, { id: tree.almacenNorte.id, to: tree.sedeSur.id })
    const { id } = onlyEntry(await entriesOf(company.id), 'core.units.moved')

    // Both places are above the unit in the entry, and today one hangs from the other.
    await moved(units, { id: tree.sedeSur.id, to: tree.sedeNorte.id })

    expect(namesOf(await record({ person: owner, company }, id))).toEqual([
      'Sede Sur › Almacén Norte',
    ])
  })

  it('@id:companies-646-4 follows the tree of today for an entry written without one', async () => {
    const { company, tree, planta, almacen, luis, units, owner } = await withPlanta()
    const id = await insertEntry(company, {
      at: minutesAgo(5),
      actorId: luis.userId,
      target: { type: 'unit', id: almacen.id },
      direct: [{ id: almacen.id, name: 'Almacén' }],
      above: [
        { id: tree.sedeNorte.id, name: 'Sede Norte' },
        { id: planta.id, name: 'Planta 1' },
      ],
    })

    await moved(units, { id: planta.id, to: tree.root.id })
    await moved(units, { id: tree.sedeNorte.id, to: planta.id })
    await moved(units, { id: almacen.id, to: tree.sedeNorte.id })

    expect(namesOf(await record({ person: owner, company }, id))).toEqual([
      'Planta 1 › Sede Norte › Almacén',
    ])
  })
})
