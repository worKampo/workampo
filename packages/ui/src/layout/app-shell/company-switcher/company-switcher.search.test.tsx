import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  companyButton,
  EIGHT,
  openWithKeyboard,
  pressWithMouse,
  renderSwitcher,
  rowsOf,
  SEVEN,
  SWITCHER_LABELS,
} from './company-switcher.test-support'

// Ticket #447: the search box of the company switcher, from 8 companies.
afterEach(() => {
  vi.restoreAllMocks()
})

it('@id:companies-447-2 up to 7 companies there is no search box', async () => {
  await renderSwitcher({ rows: SEVEN })

  const { menu } = await openWithKeyboard()

  expect(within(menu).queryByRole('searchbox')).toBeNull()
  expect(rowsOf(menu)).toHaveLength(7)
})

it('@id:companies-447-2 from 8 companies a search box comes first, with the focus when it opens', async () => {
  await renderSwitcher({ rows: EIGHT })

  const { menu } = await openWithKeyboard()

  const search = within(menu).getByRole('searchbox', { name: SWITCHER_LABELS.search })
  await waitFor(() => expect(document.activeElement).toBe(search))
  const first = rowsOf(menu)[0] as HTMLElement
  expect(search.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('@id:companies-447-2 opened with the mouse, from 8 companies the search box has the focus too', async () => {
  await renderSwitcher({ rows: EIGHT })

  pressWithMouse(companyButton())

  const menu = await screen.findByRole('menu')
  const search = within(menu).getByRole('searchbox', { name: SWITCHER_LABELS.search })
  await waitFor(() => expect(document.activeElement).toBe(search))
})

it('@id:companies-447-2 the search filters by name, ignoring case and accents', async () => {
  await renderSwitcher({ rows: EIGHT })
  const { menu } = await openWithKeyboard()
  const search = within(menu).getByRole('searchbox', { name: SWITCHER_LABELS.search })

  fireEvent.change(search, { target: { value: 'CLINICA' } })
  expect(rowsOf(menu).map((row) => row.textContent)).toEqual([
    expect.stringContaining('Clínica Norte'),
  ])
  fireEvent.change(search, { target: { value: 'ébano' } })
  expect(rowsOf(menu).map((row) => row.textContent)).toEqual([
    expect.stringContaining('Hotel Ébano'),
  ])
  fireEvent.change(search, { target: { value: 'nandu' } })
  expect(rowsOf(menu).map((row) => row.textContent)).toEqual([
    expect.stringContaining('Cooperativa Agrícola Ñandú'),
  ])
  fireEvent.change(search, { target: { value: 'sol' } })
  expect(rowsOf(menu)).toHaveLength(2)
})

it('@id:companies-447-2 a search with no match says «Ninguna empresa coincide» and nothing else', async () => {
  await renderSwitcher({ rows: EIGHT })
  const { menu } = await openWithKeyboard()
  const search = within(menu).getByRole('searchbox', { name: SWITCHER_LABELS.search })

  fireEvent.change(search, { target: { value: 'zzz' } })

  expect(within(menu).getByText(SWITCHER_LABELS.noMatch)).toBeTruthy()
  expect(within(menu).queryAllByRole('menuitemradio')).toHaveLength(0)
  expect(within(menu).queryAllByRole('button')).toHaveLength(0)
})

it('@id:companies-447-2 a search with no match is announced while the focus stays in the box', async () => {
  await renderSwitcher({ rows: EIGHT })
  const { menu } = await openWithKeyboard()
  const search = within(menu).getByRole('searchbox', { name: SWITCHER_LABELS.search })
  const status = within(menu).getByRole('status')
  expect(status.textContent).toBe('')

  fireEvent.change(search, { target: { value: 'zzz' } })

  expect(status.textContent).toBe(SWITCHER_LABELS.noMatch)
  expect(within(menu).getByRole('status')).toBe(status)
})

it('@id:companies-447-2 a list that drops under 8 while filtered keeps the search box, to clear the filter', async () => {
  const { update } = await renderSwitcher({ rows: EIGHT })
  const { menu } = await openWithKeyboard()
  fireEvent.change(within(menu).getByRole('searchbox'), { target: { value: 'ébano' } })

  update({ rows: SEVEN })

  const search = within(menu).getByRole('searchbox', { name: SWITCHER_LABELS.search })
  expect(within(menu).getByRole('status').textContent).toBe(SWITCHER_LABELS.noMatch)
  fireEvent.change(search, { target: { value: '' } })
  expect(rowsOf(menu)).toHaveLength(7)
})

it('@id:companies-447-2 letters typed in the search box write in it and never jump to a row', async () => {
  await renderSwitcher({ rows: EIGHT })
  const { menu } = await openWithKeyboard()
  const search = within(menu).getByRole('searchbox', { name: SWITCHER_LABELS.search })
  await waitFor(() => expect(document.activeElement).toBe(search))

  // A typeahead would take «s» to Sol Bakery; the search box keeps it.
  for (const key of ['s', 'o', 'l']) {
    fireEvent.keyDown(search, { key })
    expect(document.activeElement).toBe(search)
  }
  fireEvent.change(search, { target: { value: 'sol' } })
  await new Promise((resolve) => setTimeout(resolve, 1100))

  expect(document.activeElement).toBe(search)
  expect(rowsOf(menu)).toHaveLength(2)
})

it('@id:companies-447-2 from the search box the arrow goes down to the rows, and Escape closes on the company', async () => {
  await renderSwitcher({ rows: EIGHT })
  const { button, menu } = await openWithKeyboard()
  const search = within(menu).getByRole('searchbox', { name: SWITCHER_LABELS.search })
  await waitFor(() => expect(document.activeElement).toBe(search))

  fireEvent.keyDown(search, { key: 'ArrowDown' })
  await waitFor(() => expect(document.activeElement).toBe(rowsOf(menu)[0]))
  act(() => search.focus())
  fireEvent.keyDown(search, { key: 'Escape' })

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  expect(document.activeElement).toBe(button)
})

it('a company name with markup and right-to-left text is shown as text, in its own direction, and found by the search', async () => {
  const name = '<script>alert(1)</script> شركة الشمال'
  const rows = [
    ...EIGHT.filter((row) => row.name !== 'Zeta Logística'),
    { key: 'rtl', name, role: 'Lector', avatar: null, href: '/c/rtl' },
  ]
  await renderSwitcher({ rows })
  const { menu } = await openWithKeyboard()

  const label = within(menu).getByText(name)
  expect(label.getAttribute('dir')).toBe('auto')
  expect(document.querySelector('script')).toBeNull()
  fireEvent.change(within(menu).getByRole('searchbox'), { target: { value: 'شركة' } })
  expect(rowsOf(menu)).toHaveLength(1)
  fireEvent.change(within(menu).getByRole('searchbox'), { target: { value: '<script>' } })
  expect(rowsOf(menu)).toHaveLength(1)
})
