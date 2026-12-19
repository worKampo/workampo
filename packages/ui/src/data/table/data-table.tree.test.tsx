import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  baseState,
  MEMBERS,
  type Member,
  memberConfig,
} from '../test-support/ui/sample.test-support'
import { bodyRows, stubScreen, unstubScreen } from '../test-support/ui/sample-screen.test-support'
import { renderTable } from './table.test-support'

// #395, «El árbol mantiene su jerarquía y no ordena»: the tree mode of the table (`config.tree`, mode id `tree`), its
// order, its toggles and its search.
const at = (i: number) => MEMBERS[i] as Member
const TREE: Member[] = [
  { ...at(2), id: 'child', name: 'Hija', parent: 'root' },
  { ...at(0), id: 'root', name: 'Raíz', parent: null },
  { ...at(1), id: 'grandchild', name: 'Nieta', parent: 'child' },
  { ...at(3), id: 'lost', name: 'Suelta', parent: 'missing' },
]
const config = () => memberConfig({ tree: { parent: (row) => row.parent } })
const first = (row: HTMLElement) => within(row).getAllByRole('cell')[0]
const TOGGLE_TREE: Member[] = [
  { ...at(0), id: 'root', name: 'Raíz', parent: null },
  { ...at(1), id: 'child', name: 'Hija', parent: 'root' },
  { ...at(2), id: 'grandchild', name: 'Nieta', parent: 'child' },
]
const names = () => bodyRows().map((row) => first(row)?.textContent)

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

it('#395 a branch has a toggle, open by default, and a closed branch hides its descendants', async () => {
  await renderTable({ config: config(), rows: TOGGLE_TREE, mode: 'tree' })
  const toggle = screen.getByRole('button', { name: 'Cerrar Raíz' })
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  expect(screen.queryByRole('button', { name: /Nieta/ })).toBeNull()

  fireEvent.click(toggle)

  expect(names()).toEqual(['Raíz'])
  expect(screen.getByRole('button', { name: 'Abrir Raíz' }).getAttribute('aria-expanded')).toBe(
    'false',
  )
})

it('#395 the closed branches are forgotten when the search changes', async () => {
  const { update } = await renderTable({ config: config(), rows: TOGGLE_TREE, mode: 'tree' })
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Hija' }))
  expect(names()).toEqual(['Raíz', 'Hija'])

  update({ state: baseState({ q: 'a' }) })

  expect(names()).toEqual(['Raíz', 'Hija', 'Nieta'])
})

it('#395 a search shows the match and its ancestors, dimmed', async () => {
  await renderTable({
    config: config(),
    rows: TOGGLE_TREE,
    mode: 'tree',
    state: baseState({ q: 'Nieta' }),
  })

  expect(names()).toEqual(['Raíz', 'Hija', 'Nieta'])
  expect(bodyRows().map((row) => row.className.includes('text-text-3'))).toEqual([
    true,
    true,
    false,
  ])
})

it('#395 each tree row says its level', async () => {
  await renderTable({ config: config(), rows: TOGGLE_TREE, mode: 'tree' })

  expect(bodyRows().map((row) => row.getAttribute('aria-level'))).toEqual(['1', '2', '3'])
})

it('#395 on touch the tree cards are indented by depth, with the same toggle', async () => {
  stubScreen('touch')
  await renderTable({ config: config(), rows: TOGGLE_TREE, mode: 'tree' })

  const cards = screen.getAllByRole('listitem')
  expect(cards.map((card) => card.getAttribute('data-depth'))).toEqual(['0', '1', '2'])
  expect(screen.getByRole('list', { name: 'miembros' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Hija' }))

  expect(screen.getAllByRole('listitem')).toHaveLength(2)
  unstubScreen()
})
