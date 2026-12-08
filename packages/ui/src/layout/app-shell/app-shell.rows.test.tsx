import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TopbarCompany } from './items/topbar-company'
import { floating, LABELS, precedes, rail, tabTo } from './test-support/fixtures.test-support'
import { renderShell } from './test-support/render.test-support'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('@id:companies-313-1 the side menu holds the search and the notifications in one row and ends with the user', async () => {
  await renderShell({
    search: <button type="button">Buscar</button>,
    notifications: <button type="button">Notificaciones</button>,
  })

  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))

  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const search = within(dialog).getByRole('button', { name: 'Buscar' })
  const bell = within(dialog).getByRole('button', { name: 'Notificaciones' })
  expect(bell.parentElement?.className).toContain('items-center')
  expect(bell.parentElement?.className).not.toContain('flex-col')
  expect(search.parentElement?.parentElement).toBe(bell.parentElement)
  const stops = [...dialog.querySelectorAll<HTMLElement>('a[href], button')]
  expect(stops.at(-1)?.textContent).toBe('Ana')
  expect(precedes(bell, within(dialog).getByRole('navigation'))).toBe(true)
})

it('@id:companies-313-1 the sidebar puts the search, which grows, and the bell at its right in one row', async () => {
  await renderShell({
    search: <button type="button">Buscar</button>,
    notifications: <button type="button">Notificaciones</button>,
  })
  const sidebar = within(rail())

  const search = sidebar.getByRole('button', { name: 'Buscar' })
  const bell = sidebar.getByRole('button', { name: 'Notificaciones' })

  expect(bell.parentElement?.className).not.toContain('flex-col')
  expect(search.parentElement?.parentElement).toBe(bell.parentElement)
  expect(search.parentElement?.className).toContain('grow')
})

it('@id:companies-313-2 the rail stacks the two icons', async () => {
  await renderShell({
    collapsed: true,
    search: <button type="button">Buscar</button>,
    notifications: <button type="button">Notificaciones</button>,
  })
  const sidebar = within(rail())

  const bell = sidebar.getByRole('button', { name: 'Notificaciones' })

  expect(bell.parentElement?.className).toContain('flex-col')
  expect(bell.parentElement).toBe(
    sidebar.getByRole('button', { name: 'Buscar' }).parentElement?.parentElement,
  )
})

it('@id:companies-313-2 the search stays the same element, focused, when the rail unfolds', async () => {
  await renderShell({
    collapsed: true,
    search: <button type="button">Buscar</button>,
    notifications: <button type="button">Notificaciones</button>,
  })
  const search = within(rail()).getByRole('button', { name: 'Buscar' })

  tabTo(search)

  expect(floating()).toBe(true)
  expect(within(rail()).getByRole('button', { name: 'Buscar' })).toBe(search)
  expect(document.activeElement).toBe(search)
})

it('draws no row while neither slot is filled (ticket 313)', async () => {
  await renderShell()

  expect(rail().querySelector('nav')?.previousElementSibling).toBeNull()
})

it('@id:companies-196-2 the topbar holds the company and then the notifications, with no account button', async () => {
  await renderShell({
    topbar: <TopbarCompany avatar={null} name="Northwind Logistics" />,
    notifications: <button type="button">Notificaciones</button>,
  })

  const topbar = screen.getByRole('banner')
  const bell = within(topbar).getByRole('button', { name: 'Notificaciones' })

  expect(precedes(within(topbar).getByText('Northwind Logistics'), bell)).toBe(true)
  expect(within(topbar).queryByRole('button', { name: 'Ana' })).toBeNull()
})

it('@id:companies-196-2 a folded rail does not reach the side menu', async () => {
  await renderShell({ collapsed: true })

  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))

  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  expect(within(dialog).getByText('Inicio').className).not.toContain('sr-only')
  expect(within(dialog).queryByRole('button', { name: LABELS.pin })).toBeNull()
  expect(within(dialog).queryByRole('button', { name: LABELS.expand })).toBeNull()
})

it('@id:companies-196-3 the sidebar reads company, collapse, search, notifications, navigation and user', async () => {
  await renderShell({
    search: <button type="button">Buscar</button>,
    notifications: <button type="button">Notificaciones</button>,
  })
  const sidebar = within(rail())

  const order = [
    sidebar.getByRole('link', { name: /Northwind Logistics/ }),
    sidebar.getByRole('button', { name: LABELS.collapse }),
    sidebar.getByRole('button', { name: 'Buscar' }),
    sidebar.getByRole('button', { name: 'Notificaciones' }),
    sidebar.getByRole('navigation'),
    sidebar.getByRole('button', { name: 'Ana' }),
  ]

  for (const [i, element] of order.slice(1).entries())
    expect(precedes(order[i] as HTMLElement, element), element.textContent ?? '').toBe(true)
})
