import { type APIRequestContext, expect, test } from '@playwright/test'
import { isStaging, made, ownNorthwind } from '../units/units.test-support'
import { unitsApi } from '../units/units.units-api.test-support'
import {
  askEntry,
  insertEntries,
  LOCAL_ONLY,
  minutesAgo,
  readHistory,
} from './history.test-support'

// Ticket #646: the record of an entry shows the path its units had when it was written, as the API answers it.

type EntryRecord = {
  changes: { field: string; before: unknown }[]
  paths: { id: string; name: string | null }[][]
}
type By = { owner: APIRequestContext; slug: string }

// The one entry of the history with this action on this unit or company.
async function entryId({ owner, slug }: By, { action, on }: { action: string; on: string }) {
  const { items } = await readHistory(owner, { slug })
  const found = items.filter((item) => item.action === action && item.target.id === on)
  expect(found, action).toHaveLength(1)

  return found[0]?.id ?? ''
}

async function record({ owner, slug }: By, id: string) {
  const response = await askEntry(owner, { slug, id })
  expect(response.status()).toBe(200)

  return (await response.json()) as EntryRecord
}

// The paths by their names, in a stable order.
const namesOf = ({ paths }: EntryRecord) =>
  paths.map((path) => path.map((unit) => unit.name).join(' › ')).sort()

async function moved({ owner, slug }: By, { id, to }: { id: string; to: string }) {
  expect((await unitsApi(owner, slug).move(id, to)).status()).toBe(200)
}

// Northwind with «Sede Norte › Planta 1 › Almacén».
async function northwindWithPlanta() {
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const planta = await made(owner, {
    slug,
    parentId: tree.sedeNorte,
    name: 'Planta 1',
    kind: 'Zona',
  })
  const almacen = await made(owner, { slug, parentId: planta, name: 'Almacén', kind: 'Área' })

  return { by: { owner, slug }, company, tree, planta, almacen }
}

test('@id:companies-646-1 the record of a rename keeps its path after those above the unit change their order', async () => {
  const { by, company, tree, planta, almacen } = await northwindWithPlanta()
  const renamed = await unitsApi(by.owner, by.slug).update(almacen, { name: 'Almacén Norte' })
  expect(renamed.status()).toBe(200)
  const id = await entryId(by, { action: 'core.units.renamed', on: almacen })

  await moved(by, { id: planta, to: company.id })
  await moved(by, { id: tree.sedeNorte, to: planta })

  expect(namesOf(await record(by, id))).toEqual(['Sede Norte › Planta 1 › Almacén Norte'])
})

test('@id:companies-646-2 the record of a deactivation keeps the paths after a unit of it moves', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const by = { owner, slug: company.slug }
  const units = unitsApi(owner, company.slug)
  expect((await units.deactivate(tree.sedeNorte)).status()).toBe(200)
  const id = await entryId(by, { action: 'core.units.deactivated', on: tree.sedeNorte })

  expect((await units.reactivate(tree.sedeNorte)).status()).toBe(200)
  expect((await units.reactivate(tree.almacenNorte)).status()).toBe(200)
  await moved(by, { id: tree.almacenNorte, to: tree.sedeSur })

  expect(namesOf(await record(by, id))).toEqual([
    'Sede Norte',
    'Sede Norte › Almacén Norte',
    'Sede Norte › Oficina Norte',
  ])
})

test('@id:companies-646-3 the record of a move shows the destination, and its change where it came from', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const by = { owner, slug: company.slug }
  await moved(by, { id: tree.almacenNorte, to: tree.sedeSur })
  const id = await entryId(by, { action: 'core.units.moved', on: tree.almacenNorte })

  const read = await record(by, id)

  expect(namesOf(read)).toEqual(['Sede Sur › Almacén Norte'])
  expect(read.changes).toEqual([
    expect.objectContaining({
      field: 'parent',
      before: expect.objectContaining({ id: tree.sedeNorte, name: 'Sede Norte' }),
    }),
  ])
})

test('@id:companies-646-4 the record of an entry stored without a path follows the tree of today', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { by, company, tree, planta, almacen } = await northwindWithPlanta()
  const [id = ''] = await insertEntries(company, [
    {
      at: minutesAgo(5),
      actorId: crypto.randomUUID(),
      action: 'core.units.renamed',
      target: { type: 'unit', id: almacen },
      direct: [{ id: almacen, name: 'Almacén' }],
      above: [
        { id: tree.sedeNorte, name: 'Sede Norte' },
        { id: planta, name: 'Planta 1' },
      ],
    },
  ])

  await moved(by, { id: planta, to: company.id })
  await moved(by, { id: tree.sedeNorte, to: planta })
  await moved(by, { id: almacen, to: tree.sedeNorte })

  expect(namesOf(await record(by, id))).toEqual(['Planta 1 › Sede Norte › Almacén'])
})
