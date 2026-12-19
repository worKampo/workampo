import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Member } from '../test-support/ui/planned-types.test-support'
import { baseState, MEMBERS, memberConfig } from '../test-support/ui/sample.test-support'
import { bodyRows } from '../test-support/ui/sample-screen.test-support'
import { renderTable } from './table.test-support'

// #395, «El árbol mantiene su jerarquía y no ordena»: the tree mode of the table (`config.tree`, mode id `tree`).
const at = (i: number) => MEMBERS[i] as Member
const TREE: Member[] = [
  { ...at(2), id: 'child', name: 'Hija', parent: 'root' },
  { ...at(0), id: 'root', name: 'Raíz', parent: null },
  { ...at(1), id: 'grandchild', name: 'Nieta', parent: 'child' },
  { ...at(3), id: 'lost', name: 'Suelta', parent: 'missing' },
]
const config = () => memberConfig({ tree: { parent: (row) => row.parent } })
const first = (row: HTMLElement) => within(row).getAllByRole('cell')[0]

it('#395 the tree draws the rows in hierarchy order, a branch right after its parent', async () => {
  await renderTable({ config: config(), rows: TREE, mode: 'tree' })

  expect(bodyRows().map((row) => first(row)?.textContent)).toEqual([
    'Raíz',
    'Hija',
    'Nieta',
    'Suelta',
  ])
})

it('#395 each row says its depth, and a row whose parent is missing is at the top', async () => {
  await renderTable({ config: config(), rows: TREE, mode: 'tree' })

  expect(bodyRows().map((row) => row.getAttribute('data-depth'))).toEqual(['0', '1', '2', '0'])
})

it('#395 the tree has no sort: no header buttons and no aria-sort', async () => {
  await renderTable({
    config: config(),
    rows: TREE,
    mode: 'tree',
    state: baseState({ sort: 'name' }),
  })

  expect(screen.queryAllByRole('columnheader').some((th) => th.hasAttribute('aria-sort'))).toBe(
    false,
  )
  expect(
    screen.getAllByRole('columnheader').flatMap((th) => within(th).queryAllByRole('button')),
  ).toHaveLength(0)
})

it('#395 the table mode of the same list sorts as always', async () => {
  await renderTable({ config: config(), rows: TREE, mode: 'table' })

  expect(screen.getByRole('columnheader', { name: 'Nombre' }).getAttribute('aria-sort')).toBe(
    'ascending',
  )
})
