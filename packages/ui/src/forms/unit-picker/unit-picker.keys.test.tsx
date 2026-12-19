import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  closed,
  focusRow,
  openWithKeyboard,
  pickerButton,
  renderPicker,
  rightToLeft,
  rowNamed,
  rowsOf,
  searchOf,
  shown,
  waitForSearchFocus,
} from './unit-picker.test-support'

// Ticket #407, first wave: the keyboard (B6), in both directions.
const ROOT = 'Northwind Logistics'

it.fails.each(['Enter', ' ', 'ArrowDown'])(
  'B6 the key %j on the button opens the list with the focus in the search box',
  async (key) => {
    await renderPicker({ value: 'norte' })

    const { menu } = await openWithKeyboard(key)

    await waitForSearchFocus(menu)
  },
)

it.fails('B6 in the search box the letters stay in it: no typeahead to a row', async () => {
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()
  const search = searchOf(menu)
  await waitForSearchFocus(menu)

  for (const key of ['s', 'u', 'r']) fireEvent.keyDown(search, { key })
  await new Promise((resolve) => setTimeout(resolve, 600))

  expect(document.activeElement).toBe(search)
})

it.fails('B6 from the search box, ArrowDown goes to the chosen option when it is shown', async () => {
  await renderPicker({ value: 'sur' })
  const { menu } = await openWithKeyboard()
  await waitForSearchFocus(menu)

  fireEvent.keyDown(searchOf(menu), { key: 'ArrowDown' })

  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, 'Sur')))
})

it.fails('B6 from the search box, ArrowDown goes to the first option when the chosen one is not shown', async () => {
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()
  await waitForSearchFocus(menu)
  fireEvent.change(searchOf(menu), { target: { value: 'sevilla' } })

  fireEvent.keyDown(searchOf(menu), { key: 'ArrowDown' })

  await waitFor(() => expect(document.activeElement).toBe(rowsOf(menu)[0]))
})

it.fails('B6 Tab in the search box closes the list', async () => {
  await renderPicker({ value: 'norte' })
  const { menu } = await openWithKeyboard()
  await waitForSearchFocus(menu)

  fireEvent.keyDown(searchOf(menu), { key: 'Tab' })

  await closed()
})

it.fails.each(['Enter', ' '])('B6 the key %j on an option chooses it and closes', async (key) => {
  const { onChange } = await renderPicker({ value: 'norte' })
  const { menu } = await openWithKeyboard()
  const row = focusRow(menu, 'Sur')

  fireEvent.keyDown(row, { key })

  await closed()
  expect(onChange).toHaveBeenCalledExactlyOnceWith('sur')
  await waitFor(() => expect(document.activeElement).toBe(pickerButton()))
})

it.fails('B6 on an option the arrows, Home and End move between rows', async () => {
  await renderPicker({ value: 'norte' })
  const { menu } = await openWithKeyboard()
  const norte = focusRow(menu, 'Norte')
  const rows = rowsOf(menu)

  fireEvent.keyDown(norte, { key: 'ArrowDown' })
  await waitFor(() => expect(document.activeElement).toBe(rows[1]))
  fireEvent.keyDown(document.activeElement as Element, { key: 'End' })
  await waitFor(() => expect(document.activeElement).toBe(rows.at(-1)))
  fireEvent.keyDown(document.activeElement as Element, { key: 'Home' })
  await waitFor(() => expect(document.activeElement).toBe(rows[0]))
})

it.fails('B6 ArrowRight unfolds a folded unit with units under it, and ArrowLeft folds it again', async () => {
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()
  const norte = focusRow(menu, 'Norte')

  fireEvent.keyDown(norte, { key: 'ArrowRight' })
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Almacén Bilbao', 'Sur'])
  expect(norte.getAttribute('aria-expanded')).toBe('true')

  fireEvent.keyDown(norte, { key: 'ArrowLeft' })
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur'])
  expect(norte.getAttribute('aria-expanded')).toBe('false')
})

it.fails('B6 ArrowRight on an unfolded unit and ArrowLeft on a folded one do nothing', async () => {
  await renderPicker({ value: 'muelle' })
  const { menu } = await openWithKeyboard()

  fireEvent.keyDown(focusRow(menu, 'Norte'), { key: 'ArrowRight' })
  fireEvent.keyDown(focusRow(menu, 'Sur'), { key: 'ArrowLeft' })

  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Almacén Bilbao', 'Muelle 2', 'Sur'])
})

it.fails('B6 the arrows fold nothing on a leaf nor on the root', async () => {
  await renderPicker({ value: 'muelle' })
  const { menu } = await openWithKeyboard()
  const before = shown(menu)

  for (const name of ['Muelle 2', ROOT]) {
    fireEvent.keyDown(focusRow(menu, name), { key: 'ArrowRight' })
    fireEvent.keyDown(focusRow(menu, name), { key: 'ArrowLeft' })
  }

  expect(shown(menu)).toEqual(before)
  expect(screen.getByRole('menu')).toBe(menu)
  expect(within(menu).getAllByRole('menuitemradio')).toHaveLength(before.length)
})

it.fails('B6 in right-to-left the arrows are mirrored: ArrowLeft unfolds and ArrowRight folds', async () => {
  rightToLeft()
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()
  const norte = focusRow(menu, 'Norte')

  fireEvent.keyDown(norte, { key: 'ArrowRight' })
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur'])
  fireEvent.keyDown(norte, { key: 'ArrowLeft' })
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Almacén Bilbao', 'Sur'])
  fireEvent.keyDown(norte, { key: 'ArrowRight' })
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur'])
})
