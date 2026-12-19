import { describe, expect, it } from 'vitest'
import { loadListTree } from '../test-support/planned.test-support'

// Ticket #395, «El modo árbol»: the hierarchy in order, the matches with their ancestors dimmed, a row whose
// parent is missing at the top. `state/list-tree.ts` does not exist yet, so each test is `it.fails` until T3.
type Node = { id: string; parent: string | null }

const node = (id: string, parent: string | null): Node => ({ id, parent })
const by = { id: (row: Node) => row.id, parent: (row: Node) => row.parent }
const allOpen = () => true

// finca ─ nave ─ lote 1
//       │      └ lote 2
//       └ casa
const ROWS = [
  node('finca', null),
  node('nave', 'finca'),
  node('lote1', 'nave'),
  node('lote2', 'nave'),
  node('casa', 'finca'),
]

describe('treeRows', () => {
  it.fails("lists the hierarchy depth first, with each row's depth, whatever order the rows came in", async () => {
    const { treeRows } = await loadListTree()
    const shuffled = [ROWS[4], ROWS[2], ROWS[0], ROWS[3], ROWS[1]].filter(
      (row): row is Node => row !== undefined,
    )
    const rows = treeRows(shuffled, { ...by, open: allOpen })

    expect(rows.map(({ id, depth }) => [id, depth])).toEqual([
      ['finca', 0],
      ['casa', 1],
      ['nave', 1],
      ['lote2', 2],
      ['lote1', 2],
    ])
  })

  it.fails('siblings keep the order of the rows', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows(ROWS, { ...by, open: allOpen })

    expect(rows.map(({ id }) => id)).toEqual(['finca', 'nave', 'lote1', 'lote2', 'casa'])
  })

  it.fails('says how many children each row has and whether its branch is open', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows(ROWS, { ...by, open: allOpen })

    expect(rows.map(({ id, kids, open }) => [id, kids, open])).toEqual([
      ['finca', 2, true],
      ['nave', 2, true],
      ['lote1', 0, true],
      ['lote2', 0, true],
      ['casa', 0, true],
    ])
  })

  it.fails('hides the children of a branch the person closed', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows(ROWS, { ...by, open: (id) => id !== 'nave' })

    expect(rows.map(({ id, open }) => [id, open])).toEqual([
      ['finca', true],
      ['nave', false],
      ['casa', true],
    ])
    expect(rows[1]?.kids).toBe(2)
  })

  it.fails('without a search nor filters nothing is an ancestor', async () => {
    const { treeRows } = await loadListTree()

    expect(treeRows(ROWS, { ...by, open: allOpen }).some((row) => row.anc)).toBe(false)
  })

  it.fails('a search shows the matches and their ancestors, the ancestors dimmed, and no other row', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows(ROWS, { ...by, matches: new Set(['lote2']), open: allOpen })

    expect(rows.map(({ id, depth, match, anc }) => [id, depth, match, anc])).toEqual([
      ['finca', 0, false, true],
      ['nave', 1, false, true],
      ['lote2', 2, true, false],
    ])
  })

  it.fails('a match that is also an ancestor of another match is a match, not dimmed', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows(ROWS, { ...by, matches: new Set(['nave', 'lote1']), open: allOpen })

    expect(rows.map(({ id, match, anc }) => [id, match, anc])).toEqual([
      ['finca', false, true],
      ['nave', true, false],
      ['lote1', true, false],
    ])
  })

  it.fails('counts as children only the rows that are shown', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows(ROWS, { ...by, matches: new Set(['lote2']), open: allOpen })

    expect(rows.map(({ id, kids }) => [id, kids])).toEqual([
      ['finca', 1],
      ['nave', 1],
      ['lote2', 0],
    ])
  })

  it.fails('opens every branch that holds a match, even one the person had closed', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows(ROWS, { ...by, matches: new Set(['lote1']), open: () => false })

    expect(rows.map(({ id, open }) => [id, open])).toEqual([
      ['finca', true],
      ['nave', true],
      ['lote1', true],
    ])
  })

  it.fails('a search with no match shows nothing', async () => {
    const { treeRows } = await loadListTree()

    expect(treeRows(ROWS, { ...by, matches: new Set(), open: allOpen })).toEqual([])
  })

  it.fails('a row whose parent is missing is at the top, with its own children below', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows([node('root', null), node('orphan', 'gone'), node('child', 'orphan')], {
      ...by,
      open: allOpen,
    })

    expect(rows.map(({ id, depth }) => [id, depth])).toEqual([
      ['root', 0],
      ['orphan', 0],
      ['child', 1],
    ])
  })

  it.fails('a match whose parent is missing is at the top and not dimmed', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows([node('orphan', 'gone'), node('child', 'orphan')], {
      ...by,
      matches: new Set(['child']),
      open: allOpen,
    })

    expect(rows.map(({ id, depth, anc }) => [id, depth, anc])).toEqual([
      ['orphan', 0, true],
      ['child', 1, false],
    ])
  })

  it.fails('hands back each row itself, and an empty list gives an empty tree', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows(ROWS, { ...by, open: allOpen })

    expect(rows[0]?.row).toBe(ROWS[0])
    expect(treeRows([], { ...by, open: allOpen })).toEqual([])
  })

  it.fails('works with unicode ids', async () => {
    const { treeRows } = await loadListTree()
    const rows = treeRows([node('山田', null), node('Ñandú', '山田')], { ...by, open: allOpen })

    expect(rows.map(({ id, depth }) => [id, depth])).toEqual([
      ['山田', 0],
      ['Ñandú', 1],
    ])
  })
})
