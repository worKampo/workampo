import { fireEvent, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  closed,
  LABELS,
  openWithKeyboard,
  renderPicker,
  rowNamed,
  rowsOf,
  searchOf,
  shown,
} from './unit-picker.test-support'

// Ticket #407, first wave: the tree, its folding and the opening state (E3, E4).
const ROOT = 'Northwind Logistics'

it('E3 the root has no chevron and never folds; a unit with units under it has one, a leaf none', async () => {
  await renderPicker({ value: 'muelle' })
  const { menu } = await openWithKeyboard()

  expect(within(rowNamed(menu, ROOT)).queryByRole('button')).toBeNull()
  expect(rowNamed(menu, ROOT).getAttribute('aria-expanded')).toBeNull()
  expect(within(rowNamed(menu, 'Norte')).queryByRole('button')).toBeNull()
  const fold = within(menu).getByRole('button', { name: LABELS.fold('Norte') })
  expect(fold.getAttribute('aria-expanded')).toBe('true')
  expect(fold.getAttribute('tabindex')).toBe('-1')
  expect(within(menu).queryByRole('button', { name: /Muelle 2/ })).toBeNull()
})

it('E3 the item of a unit with units under it carries aria-expanded, a leaf does not', async () => {
  await renderPicker({ value: 'muelle' })
  const { menu } = await openWithKeyboard()

  expect(rowNamed(menu, 'Norte').getAttribute('aria-expanded')).toBe('true')
  expect(rowNamed(menu, 'Sur').getAttribute('aria-expanded')).toBe('false')
  expect(rowNamed(menu, 'Muelle 2').getAttribute('aria-expanded')).toBeNull()
})

it('E3 the chevron folds and unfolds with its action as the name', async () => {
  await renderPicker({ value: 'muelle' })
  const { menu } = await openWithKeyboard()

  fireEvent.click(within(menu).getByRole('button', { name: 'Plegar Norte' }))
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur'])
  expect(rowNamed(menu, 'Norte').getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(within(menu).getByRole('button', { name: 'Desplegar Sur' }))
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur', 'Sevilla'])
})

it('E3 folding with the chevron does not choose the unit nor close the list', async () => {
  const { onChange } = await renderPicker({ value: 'muelle' })
  const { menu } = await openWithKeyboard()

  fireEvent.click(within(menu).getByRole('button', { name: 'Plegar Norte' }))

  expect(onChange).not.toHaveBeenCalled()
  expect(menu.isConnected).toBe(true)
})

it('E4 the first time, with no value, the root and its children are shown and the rest folded', async () => {
  await renderPicker({ value: undefined })

  const { menu } = await openWithKeyboard()

  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur'])
})

it('E4 the first time, the branch of the chosen unit is unfolded down to it', async () => {
  await renderPicker({ value: 'muelle' })

  const { menu } = await openWithKeyboard()

  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Almacén Bilbao', 'Muelle 2', 'Sur'])
})

it('E4 the branch of a chosen unit of the other side opens that one and folds the first', async () => {
  await renderPicker({ value: 'sevilla' })

  const { menu } = await openWithKeyboard()

  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur', 'Sevilla'])
})

it("E4 the units asked open at first open too, besides the chosen unit's branch", async () => {
  await renderPicker({ value: 'muelle', unfolded: ['sur'] })

  const { menu } = await openWithKeyboard()

  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Almacén Bilbao', 'Muelle 2', 'Sur', 'Sevilla'])
})

it('E4 what the person folds is kept when the list closes and opens again', async () => {
  await renderPicker({ value: 'muelle' })
  const first = await openWithKeyboard()
  fireEvent.click(within(first.menu).getByRole('button', { name: 'Plegar Norte' }))
  fireEvent.click(within(first.menu).getByRole('button', { name: 'Desplegar Sur' }))
  fireEvent.keyDown(searchOf(first.menu), { key: 'Escape' })
  await closed()

  const { menu } = await openWithKeyboard()

  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur', 'Sevilla'])
})

it('E4 a new mount starts again from the opening state', async () => {
  const first = await renderPicker({ value: 'muelle' })
  const open = await openWithKeyboard()
  fireEvent.click(within(open.menu).getByRole('button', { name: 'Plegar Norte' }))
  fireEvent.keyDown(searchOf(open.menu), { key: 'Escape' })
  await closed()
  first.unmount()

  await renderPicker({ value: 'muelle' })
  const { menu } = await openWithKeyboard()

  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Almacén Bilbao', 'Muelle 2', 'Sur'])
  expect(rowsOf(menu)).toHaveLength(5)
})

it('E4 a unit whose id is an Object.prototype name stays folded: only own fold preferences count', async () => {
  await renderPicker({
    options: [
      { id: 'root', name: 'Northwind Logistics', depth: 0 },
      { id: 'constructor', name: 'Norte', depth: 1 },
      { id: 'leaf', name: 'Almacén Bilbao', depth: 2 },
    ],
    value: undefined,
  })

  const { menu } = await openWithKeyboard()

  expect(shown(menu)).toEqual([ROOT, 'Norte'])
})
