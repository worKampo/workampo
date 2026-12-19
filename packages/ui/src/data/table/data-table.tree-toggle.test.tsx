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

// #395, «El árbol mantiene su jerarquía»: each branch opens or closes by the person; a search shows the matches with
// their ancestors dimmed.
const at = (i: number) => MEMBERS[i] as Member
const TREE: Member[] = [
  { ...at(0), id: 'root', name: 'Raíz', parent: null },
  { ...at(1), id: 'child', name: 'Hija', parent: 'root' },
  { ...at(2), id: 'grandchild', name: 'Nieta', parent: 'child' },
]
const config = () => memberConfig({ tree: { parent: (row) => row.parent } })
const names = () => bodyRows().map((row) => within(row).getAllByRole('cell')[0]?.textContent)

it('#395 a branch has a toggle, open by default, and a closed branch hides its descendants', async () => {
  await renderTable({ config: config(), rows: TREE, mode: 'tree' })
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
  const { update } = await renderTable({ config: config(), rows: TREE, mode: 'tree' })
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Hija' }))
  expect(names()).toEqual(['Raíz', 'Hija'])

  update({ state: baseState({ q: 'a' }) })

  expect(names()).toEqual(['Raíz', 'Hija', 'Nieta'])
})

it('#395 a search shows the match and its ancestors, dimmed', async () => {
  await renderTable({
    config: config(),
    rows: TREE,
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
  await renderTable({ config: config(), rows: TREE, mode: 'tree' })

  expect(bodyRows().map((row) => row.getAttribute('aria-level'))).toEqual(['1', '2', '3'])
})

it('#395 on touch the tree cards are indented by depth, with the same toggle', async () => {
  stubScreen('touch')
  await renderTable({ config: config(), rows: TREE, mode: 'tree' })

  const cards = screen.getAllByRole('listitem')
  expect(cards.map((card) => card.getAttribute('data-depth'))).toEqual(['0', '1', '2'])
  expect(screen.getByRole('list', { name: 'miembros' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Hija' }))

  expect(screen.getAllByRole('listitem')).toHaveLength(2)
  unstubScreen()
})
