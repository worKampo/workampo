import { describe, expect, it } from 'vitest'
import { addMember } from '../../units/units.test-support'
import { northwind, onlyEntry, unitEntries } from '../history.test-support'
import { type HistoryItem, historyPage } from './list-history.test-support'

// Ticket #595: what each entry brings to its reader, from changes really made through the API: ids turned into names,
// and nothing the contract does not name.

const FIELDS = [
  'action',
  'actor',
  'area',
  'changes',
  'consequences',
  'createdAt',
  'id',
  'target',
  'undoes',
  'units',
]

function itemOf(items: readonly HistoryItem[], action: string) {
  const found = items.filter((item) => item.action === action)
  expect(found, action).toHaveLength(1)

  return found[0] as HistoryItem
}

describe('what an entry brings', () => {
  it('@id:companies-75-6 creating the company: the company and its owner, by name', async () => {
    const { company, owner, luis } = await northwind()

    const { items } = await historyPage({ token: luis.token, slug: company.slug })

    const ana = { userId: owner.userId, name: 'Ana', state: 'member' }
    const root = { id: company.id, name: company.name }
    expect(items).toHaveLength(2)
    for (const item of items) expect(Object.keys(item).sort()).toEqual(FIELDS)
    expect(itemOf(items, 'core.company.created')).toMatchObject({
      area: 'core.company',
      actor: { type: 'person', ...ana },
      target: { type: 'company', ...root },
      changes: [{ field: 'name', type: 'text', before: null, after: company.name }],
      consequences: [],
      units: [{ ...root, isRoot: true }],
    })
    expect(itemOf(items, 'core.members.owner_assigned')).toMatchObject({
      area: 'core.members',
      target: { type: 'member', ...ana },
      changes: [{ field: 'owner', type: 'person', before: null, after: ana }],
    })
  })

  it('@id:companies-75-4 a move: both places by name, the root with the name of the company, and who loses the access', async () => {
    const { company, tree, luis, units } = await northwind()
    const bea = await addMember(company, {
      roles: [{ role: 'member', unitId: tree.sedeNorte.id }],
      name: 'Bea',
    })
    expect((await units.move(tree.almacenNorte.id, tree.root.id)).status).toBe(200)
    const stored = onlyEntry(await unitEntries(company), 'core.units.moved')

    const { items } = await historyPage({ token: luis.token, slug: company.slug })

    expect(itemOf(items, 'core.units.moved')).toEqual({
      id: stored.id,
      createdAt: stored.created_at,
      action: 'core.units.moved',
      area: 'core.units',
      actor: { type: 'person', userId: luis.userId, name: 'Luis', state: 'member' },
      target: { type: 'unit', id: tree.almacenNorte.id, name: 'Almacén Norte', isRoot: false },
      changes: [
        {
          field: 'parent',
          type: 'unit',
          before: { id: tree.sedeNorte.id, name: 'Sede Norte', isRoot: false },
          after: { id: company.id, name: company.name, isRoot: true },
        },
      ],
      consequences: [
        {
          person: { userId: bea.userId, name: 'Bea', state: 'member' },
          effect: 'loses',
          roleKey: 'member',
        },
      ],
      units: [{ id: tree.almacenNorte.id, name: 'Almacén Norte', isRoot: false }],
      undoes: null,
    })
  })

  it('@id:companies-75-9 a unit keeps in each entry the name it had then, in any script', async () => {
    const { company, tree, luis, units } = await northwind()
    const names = ['Magatzem «L·l» 倉庫 🚚', "Zoë's `; DROP TABLE"]
    for (const name of names)
      expect((await units.update(tree.finanzas.id, { name })).status).toBe(200)

    const { items } = await historyPage(
      { token: luis.token, slug: company.slug },
      { 'f.action': 'core.units.renamed' },
    )

    expect(items.map((item) => item.units).sort(byName)).toEqual(
      names.map((name) => [{ id: tree.finanzas.id, name, isRoot: false }]).sort(byName),
    )
    expect(items.map((item) => item.changes[0]?.after).sort()).toEqual([...names].sort())
  })
})

const byName = (a: { name: string }[], b: { name: string }[]) =>
  (a[0]?.name ?? '') < (b[0]?.name ?? '') ? -1 : 1
