import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  CURRENT,
  EIGHT,
  ROWS,
  renderSwitcher,
  SWITCHER_LABELS,
  watchLinkClicks,
} from './company-switcher.test-support'

// Ticket #447: the company switcher in the side menu of tablet and phone (< 1024). Touching the company
// unfolds the same rows under its name, inside the panel and not in a layer above it; touching it again
// folds them. Choosing another company navigates and closes the panel.
afterEach(() => {
  vi.restoreAllMocks()
})

async function openSideMenu(options: Parameters<typeof renderSwitcher>[0] = {}) {
  const { update } = await renderSwitcher(options)
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const company = within(dialog).getByRole('button', { name: new RegExp(CURRENT) })
  return { dialog, company, update }
}

const rowsIn = (dialog: HTMLElement) =>
  ROWS.map((row) => within(dialog).getByRole('link', { name: new RegExp(row.name) }))

it('@id:companies-447-2 in the side menu the company is a button that unfolds the rows under it, inside the panel', async () => {
  const { dialog, company } = await openSideMenu()
  expect(company.getAttribute('aria-expanded')).toBe('false')
  expect(company.querySelector('[data-slot="chevron"]')).not.toBeNull()

  fireEvent.click(company)

  expect(company.getAttribute('aria-expanded')).toBe('true')
  expect(screen.queryByRole('menu')).toBeNull()
  const rows = rowsIn(dialog)
  for (const row of rows) {
    expect(dialog.contains(row)).toBe(true)
    expect(company.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  }
  // Before the rest of the menu: the rows push it down.
  const home = within(dialog).getByRole('link', { name: 'Otra' })
  for (const row of rows)
    expect(row.compareDocumentPosition(home) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('@id:companies-447-2 each row has its name and my role, at least 44 px high, and the current one is marked', async () => {
  const { dialog, company } = await openSideMenu()

  fireEvent.click(company)

  const rows = rowsIn(dialog)
  for (const [i, role] of ['Administrador', 'Propietario', 'Miembro'].entries()) {
    const row = rows[i] as HTMLElement
    expect(within(row).getByText(role).getAttribute('dir')).toBe('auto')
    expect(row.className).toMatch(/(^|\s)(min-)?h-11(\s|$)/)
  }
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([null, 'true', null])
  expect(rows.map((row) => row.getAttribute('href'))).toEqual([
    '/c/clinica-norte',
    '/c/northwind-logistics',
    '/c/sol-bakery',
  ])
})

it('@id:companies-447-2 in the side menu there is no way to create a company either', async () => {
  const { dialog, company } = await openSideMenu()

  fireEvent.click(company)

  expect(rowsIn(dialog)).toHaveLength(ROWS.length)
  expect(within(dialog).queryByText(/crear|nueva/i)).toBeNull()
})

it('@id:companies-447-2 touching the company again folds the rows', async () => {
  const { dialog, company } = await openSideMenu()
  fireEvent.click(company)
  expect(rowsIn(dialog)).toHaveLength(ROWS.length)

  fireEvent.click(company)

  expect(company.getAttribute('aria-expanded')).toBe('false')
  await waitFor(() =>
    expect(within(dialog).queryByRole('link', { name: /Clínica Norte/ })).toBeNull(),
  )
})

it('@id:companies-447-1 choosing another company leaves the navigation to its link and closes the panel', async () => {
  const clicks = watchLinkClicks()
  const { dialog, company } = await openSideMenu()
  fireEvent.click(company)

  fireEvent.click(within(dialog).getByRole('link', { name: /Clínica Norte/ }))

  expect(clicks).toEqual([{ href: '/c/clinica-norte', navigated: true }])
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menú' })).toBeNull())
})

it('@id:companies-447-2 while the list loads the panel shows three skeleton rows', async () => {
  const { dialog, company } = await openSideMenu({ rows: undefined, loading: true })

  fireEvent.click(company)

  expect(dialog.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(3)
})

it('@id:companies-447-2 a list that does not arrive says so in the panel, with «Reintentar»', async () => {
  const onRetry = vi.fn()
  const { dialog, company } = await openSideMenu({ rows: undefined, error: true, onRetry })

  fireEvent.click(company)

  expect(within(dialog).getByText(SWITCHER_LABELS.loadError)).toBeTruthy()
  expect(within(dialog).getByRole('status').textContent).toContain(SWITCHER_LABELS.loadError)
  fireEvent.click(within(dialog).getByRole('button', { name: SWITCHER_LABELS.retry }))
  expect(onRetry).toHaveBeenCalledTimes(1)
})

it('@id:companies-447-2 «Cerrar menú» stays at the top beside the company, also with the rows unfolded', async () => {
  const { dialog, company } = await openSideMenu()
  const close = within(dialog).getByRole('button', { name: 'Cerrar menú' })
  const header = close.parentElement as HTMLElement

  fireEvent.click(company)

  expect(header.contains(company)).toBe(true)
  expect(header.contains(rowsIn(dialog)[0] as HTMLElement)).toBe(true)
  // The unfolded rows make the header taller: ✕ must not centre on it.
  expect(header.className).toMatch(/(^|\s)items-start(\s|$)/)
  expect(header.className).not.toMatch(/(^|\s)items-center(\s|$)/)
})

it('@id:companies-447-1 in the side menu a click with Ctrl on the current company still opens it in another tab', async () => {
  const clicks = watchLinkClicks()
  const { dialog, company } = await openSideMenu()
  fireEvent.click(company)

  fireEvent.click(within(dialog).getByRole('link', { name: new RegExp(CURRENT) }), {
    ctrlKey: true,
  })

  expect(clicks).toEqual([{ href: '/c/northwind-logistics', navigated: true }])
})

it('@id:companies-447-2 in the side menu, from 8 companies, unfolding puts the focus in the search box', async () => {
  const { dialog, company } = await openSideMenu({ rows: EIGHT })
  act(() => company.focus())

  fireEvent.click(company)

  const search = await within(dialog).findByRole('searchbox', { name: SWITCHER_LABELS.search })
  await waitFor(() => expect(document.activeElement).toBe(search))
})

it('@id:companies-447-2 in the side menu, after «Reintentar» brings the list, the focus goes to the current company', async () => {
  const { dialog, company, update } = await openSideMenu({ rows: undefined, error: true })
  fireEvent.click(company)
  const retry = within(dialog).getByRole('button', { name: SWITCHER_LABELS.retry })
  act(() => retry.focus())
  fireEvent.click(retry)

  update({ rows: ROWS, error: false })

  const current = await within(dialog).findByRole('link', { name: new RegExp(CURRENT) })
  await waitFor(() => expect(document.activeElement).toBe(current))
})

it('@id:companies-447-2 in the side menu many companies scroll inside the panel, at most half the window', async () => {
  const { dialog, company } = await openSideMenu({ rows: EIGHT })

  fireEvent.click(company)

  const list = within(dialog).getByRole('navigation', { name: SWITCHER_LABELS.list })
  expect(list.className).toContain('overflow-y-auto')
  expect(list.className).toContain('side-list-height')
})
