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
  TREE,
  UNICODE_TREE,
  waitForSearchFocus,
} from './unit-picker.test-support'

// Ticket #407, first wave: the search (B5).
const ROOT = 'Northwind Logistics'
const type = (menu: HTMLElement, value: string) =>
  fireEvent.change(searchOf(menu), { target: { value } })

it.fails('B2 the search box always comes first and has the focus when the list opens', async () => {
  await renderPicker({ options: TREE.slice(0, 1), value: 'root' })

  const { menu } = await openWithKeyboard()

  await waitForSearchFocus(menu)
  expect(searchOf(menu).getAttribute('placeholder')).toBe(LABELS.search)
})

it.fails('B5 it filters on the name, ignoring case and accents', async () => {
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()

  type(menu, 'ALMACEN')
  expect(rowsOf(menu).map((row) => row.textContent)).toEqual([
    expect.stringContaining('Almacén Bilbao'),
    expect.stringContaining('Muelle 2'),
  ])
  type(menu, 'sevilla')
  expect(rowsOf(menu)).toHaveLength(1)
})

it.fails('B5 it filters on the path too: what is inside Norte is found by «norte»', async () => {
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()

  type(menu, 'norte')

  expect(rowsOf(menu).map((row) => row.textContent)).toEqual([
    expect.stringContaining('Norte'),
    expect.stringContaining('Almacén Bilbao'),
    expect.stringContaining('Muelle 2'),
  ])
})

it.fails('B5 with text the list is flat: every match shown whatever is folded, no chevrons', async () => {
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur'])

  type(menu, 'norte')

  expect(rowsOf(menu)).toHaveLength(3)
  expect(within(menu).queryAllByRole('button')).toHaveLength(0)
  expect(rowsOf(menu).every((row) => row.getAttribute('aria-expanded') === null)).toBe(true)
})

it.fails('B5 a result deeper than depth 1 shows its path under the name; a depth 1 result does not', async () => {
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()

  type(menu, 'norte')

  expect(rowNamed(menu, 'Muelle 2').textContent).toContain(
    'Northwind Logistics › Norte › Almacén Bilbao › Muelle 2',
  )
  expect(rowsOf(menu)[0]?.textContent).not.toContain('›')
})

it.fails('B5 the note wins over the path under a result', async () => {
  const options = TREE.map((option) =>
    option.id === 'sevilla' ? { ...option, note: 'Sede nueva' } : option,
  )
  await renderPicker({ options, value: undefined })
  const { menu } = await openWithKeyboard()

  type(menu, 'sevilla')

  const [row] = rowsOf(menu)
  expect(row?.textContent).toContain('Sede nueva')
  expect(row?.textContent).not.toContain('›')
})

it.fails('B5 no match says the no-match text in a status line and shows no row', async () => {
  await renderPicker({ value: 'norte' })
  const { menu } = await openWithKeyboard()
  const status = within(menu).getByRole('status')
  expect(status.textContent).toBe('')

  type(menu, 'zzz')

  expect(within(menu).getByRole('status').textContent).toBe(LABELS.noMatch)
  expect(within(menu).queryAllByRole('menuitemradio')).toHaveLength(0)
  expect(document.activeElement).toBe(searchOf(menu))
})

it.fails('B5 a search of only spaces is an empty one: the tree as it was, no status', async () => {
  await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()

  type(menu, '   ')

  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur'])
  expect(within(menu).getByRole('status').textContent).toBe('')
  expect(within(menu).getAllByRole('button').length).toBeGreaterThan(0)
})

it.fails('B5 closing clears the search: the next time the tree comes back', async () => {
  await renderPicker({ value: undefined })
  const first = await openWithKeyboard()
  type(first.menu, 'sur')
  fireEvent.keyDown(searchOf(first.menu), { key: 'Escape' })
  await closed()

  const { menu } = await openWithKeyboard()

  expect((searchOf(menu) as HTMLInputElement).value).toBe('')
  expect(shown(menu)).toEqual([ROOT, 'Norte', 'Sur'])
})

it.fails('B5 choosing a search result calls onChange with its id', async () => {
  const { onChange } = await renderPicker({ value: undefined })
  const { menu } = await openWithKeyboard()
  type(menu, 'muelle')

  fireEvent.click(rowsOf(menu)[0] as HTMLElement)

  expect(onChange).toHaveBeenCalledExactlyOnceWith('muelle')
})

it.fails('unicode names: ñ and accents are found without them, and typed with them', async () => {
  await renderPicker({ options: UNICODE_TREE, value: undefined })
  const { menu } = await openWithKeyboard()

  type(menu, 'nandu')
  expect(rowsOf(menu)).toHaveLength(3)
  type(menu, 'peniscola')
  expect(rowsOf(menu)).toHaveLength(1)
  type(menu, 'AÑO')
  expect(rowsOf(menu).map((row) => row.textContent)).toEqual([
    expect.stringContaining('Año Nuevo'),
    expect.stringContaining('Peñíscola'),
  ])
  type(menu, 'ano')
  expect(rowsOf(menu)).toHaveLength(2)
})
