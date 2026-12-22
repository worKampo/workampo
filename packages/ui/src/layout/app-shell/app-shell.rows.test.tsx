import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TopbarCompany } from './items/_shared/topbar-company'
import {
  ABOUT,
  floating,
  LABELS,
  precedes,
  rail,
  tabTo,
} from './test-support/_shared/fixtures.test-support'
import { renderShell } from './test-support/_shared/render.test-support'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

// Ticket #446: the row of the tools now starts with «Inicio» and ⓘ; the search is an icon, it no longer grows.
it('@id:companies-313-1 the side menu holds «Inicio», the notifications, ⓘ and the search in one row and ends with the user', async () => {
  renderShell({
    search: <button type="button">Buscar</button>,
    notifications: <button type="button">Notificaciones</button>,
  })

  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))

  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const search = within(dialog).getByRole('button', { name: 'Buscar' })
  const bell = within(dialog).getByRole('button', { name: 'Notificaciones' })
  const row = bell.parentElement
  expect(row?.className).toContain('items-center')
  expect(row?.className).not.toContain('flex-col')
  expect(row?.contains(search)).toBe(true)
  expect(row?.contains(within(dialog).getByRole('button', { name: ABOUT }))).toBe(true)
  const stops = [...dialog.querySelectorAll<HTMLElement>('a[href], button')]
  expect(stops.at(-1)?.textContent).toBe('Ana')
  expect(precedes(bell, within(dialog).getByRole('link', { name: 'Otra' }))).toBe(true)
})

it('@id:companies-313-1 the sidebar puts «Inicio» at the start of the row and the tools, the search among them, at its end', async () => {
  renderShell({
    search: <button type="button">Buscar</button>,
    notifications: <button type="button">Notificaciones</button>,
  })
  const sidebar = within(rail())

  const search = sidebar.getByRole('button', { name: 'Buscar' })
  const bell = sidebar.getByRole('button', { name: 'Notificaciones' })
  const row = bell.parentElement

  expect(row?.className).not.toContain('flex-col')
  expect(row?.contains(search)).toBe(true)
  expect(search.parentElement?.className ?? '').not.toContain('grow')
  expect(precedes(sidebar.getByRole('link', { name: 'Inicio' }), bell)).toBe(true)
})

it('@id:companies-313-2 the rail stacks the icons of the row', async () => {
  renderShell({
    collapsed: true,
    search: <button type="button">Buscar</button>,
    notifications: <button type="button">Notificaciones</button>,
  })
  const sidebar = within(rail())

  const bell = sidebar.getByRole('button', { name: 'Notificaciones' })

  expect(bell.parentElement?.className).toContain('flex-col')
  expect(bell.parentElement?.contains(sidebar.getByRole('button', { name: 'Buscar' }))).toBe(true)
  expect(bell.parentElement?.contains(sidebar.getByRole('button', { name: ABOUT }))).toBe(true)
})

it('@id:companies-313-2 the search stays the same element, focused, when the rail unfolds', async () => {
  renderShell({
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

it('@id:companies-196-2 the topbar holds the company and then the notifications, with no account button', async () => {
  renderShell({
    topbar: <TopbarCompany avatar={null} name="Northwind Logistics" />,
    notifications: <button type="button">Notificaciones</button>,
  })

  const topbar = screen.getByRole('banner')
  const bell = within(topbar).getByRole('button', { name: 'Notificaciones' })

  expect(precedes(within(topbar).getByText('Northwind Logistics'), bell)).toBe(true)
  expect(within(topbar).queryByRole('button', { name: 'Ana' })).toBeNull()
})

it('@id:companies-196-2 a folded rail does not reach the side menu', async () => {
  renderShell({ collapsed: true })

  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))

  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  expect(within(dialog).getByText('Inicio').className).not.toContain('sr-only')
  expect(within(dialog).queryByRole('button', { name: LABELS.pin })).toBeNull()
  expect(within(dialog).queryByRole('button', { name: LABELS.expand })).toBeNull()
})

it('the items of the scrolling list never shrink below their height, in the sidebar and in the side menu', async () => {
  renderShell({ section: {} })
  const listOf = (scope: HTMLElement) =>
    within(scope).getByRole('link', { name: 'Otra' }).parentElement

  expect(listOf(rail())?.className).toContain('*:shrink-0')
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })

  expect(listOf(dialog)?.className).toContain('*:shrink-0')
})
