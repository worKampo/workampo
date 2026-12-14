import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  ABOUT,
  COMPANY_TOOLTIP,
  companyLink,
  floating,
  LABELS,
  layOutText,
  precedes,
  rail,
} from './test-support/fixtures.test-support'
import { renderShell } from './test-support/render.test-support'

// Ticket #446: the top row of the side menu (Inicio at the start, the tools at the end), the company
// alone with «name · role» in its tooltip, and what goes with them. The shell they test does not exist
// yet: each test asks for it with `planned: true` and is marked `it.fails` until the code makes it pass.

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const navigation = () => within(screen.getByRole('navigation', { name: 'Principal' }))

it.fails('@id:companies-446-1 «Inicio», marked, comes first in the top row and ⓘ after it in the order of the menu, and the list has no «Inicio»', async () => {
  await renderShell({ planned: true })
  const home = navigation().getByRole('link', { name: 'Inicio' })
  const about = navigation().getByRole('button', { name: ABOUT })

  expect(home.getAttribute('aria-current')).toBe('page')
  expect(home.className.split(/\s+/)).toContain('bg-nav-active')
  expect(precedes(home, about)).toBe(true)
  expect(precedes(about, navigation().getByRole('link', { name: 'Otra' }))).toBe(true)
  expect(navigation().getAllByRole('link', { name: 'Inicio' })).toHaveLength(1)
})

it.fails('@id:companies-446-1 away from its page «Inicio» is a plain link, not marked', async () => {
  await renderShell({ planned: true, away: true })
  const home = navigation().getByRole('link', { name: 'Inicio' })

  expect(home.getAttribute('aria-current')).toBeNull()
  expect(home.className.split(/\s+/)).not.toContain('bg-nav-active')
})

it.fails('@id:companies-446-1 the tools go at the end in order: notifications, ⓘ, search', async () => {
  await renderShell({
    planned: true,
    notifications: <button type="button">Notificaciones</button>,
    search: <button type="button">Buscar</button>,
  })
  const order = [
    navigation().getByRole('link', { name: 'Inicio' }),
    navigation().getByRole('button', { name: 'Notificaciones' }),
    navigation().getByRole('button', { name: ABOUT }),
    navigation().getByRole('button', { name: 'Buscar' }),
    navigation().getByRole('link', { name: 'Otra' }),
  ]

  for (const [i, element] of order.slice(1).entries())
    expect(precedes(order[i] as HTMLElement, element), element.textContent ?? '').toBe(true)
})

it.fails('@id:companies-446-1 with no search yet the row holds only «Inicio» and ⓘ', async () => {
  await renderShell({ planned: true })

  expect(navigation().queryByRole('button', { name: /buscar/i })).toBeNull()
  expect(navigation().queryByRole('button', { name: /notificaciones/i })).toBeNull()
})

it.fails('@id:companies-446-1 on the rail the same icons stack in a column and «Inicio» keeps its name', async () => {
  await renderShell({ planned: true, collapsed: true })
  const home = within(rail()).getByRole('link', { name: 'Inicio' })
  const about = within(rail()).getByRole('button', { name: ABOUT })

  expect(within(home).getByText('Inicio').className).toContain('sr-only')
  expect(about.parentElement?.className).toContain('flex-col')
})

it.fails('@id:companies-446-1 the icons of the rail show no tooltip but «Inicio» is named for assistive technology', async () => {
  await renderShell({ planned: true, collapsed: true })

  fireEvent.focus(within(rail()).getByRole('link', { name: 'Inicio' }))
  await act(async () => {})

  expect(screen.queryByRole('tooltip')).toBeNull()
})

it.fails('@id:companies-92-1 the company shows alone, with no role under its name', async () => {
  await renderShell({ planned: true })

  const company = companyLink(/Northwind Logistics/)

  expect(company.textContent).not.toContain('Propietario')
  expect(company.getAttribute('href')).toBe('/companies')
  expect(within(company).getByText('Northwind Logistics').getAttribute('dir')).toBe('auto')
})

it.fails('@id:companies-92-1 a tooltip over the company says «name · role», whether or not the name is cut', async () => {
  layOutText({ cut: false })
  await renderShell({ planned: true })

  fireEvent.focus(companyLink(/Northwind Logistics/))

  expect((await screen.findByRole('tooltip')).textContent).toBe(COMPANY_TOOLTIP)
})

it.fails('@id:companies-92-9 a long company name is cut in one line and the tooltip reads name and role whole', async () => {
  const long = 'Cooperativa de Transportes y Logística del Noroeste Peninsular, Sociedad Anónima'
  layOutText({ cut: true })
  await renderShell({ planned: true, name: long })

  fireEvent.focus(companyLink(new RegExp(long)))

  expect((await screen.findByRole('tooltip')).textContent).toBe(`${long} · Propietario`)
})

it.fails('a company name with markup and right-to-left text is shown as text, each in its own direction', async () => {
  const name = '<script>alert(1)</script> شركة الشمال'
  layOutText({ cut: false })
  await renderShell({ planned: true, name })
  const company = companyLink(/شركة الشمال/)

  expect(company.textContent).toContain('<script>alert(1)</script>')
  expect(within(company).getByText(name).getAttribute('dir')).toBe('auto')
  fireEvent.focus(company)
  expect((await screen.findByRole('tooltip')).textContent).toBe(`${name} · Propietario`)
  expect(document.querySelector('script')).toBeNull()
})

it.fails('@id:companies-196-3 the sidebar reads company, «Soltar», «Inicio», ⓘ, the list and the user', async () => {
  await renderShell({ planned: true })
  const sidebar = within(rail())

  const order = [
    sidebar.getByRole('link', { name: /Northwind Logistics/ }),
    sidebar.getByRole('button', { name: LABELS.unpin }),
    sidebar.getByRole('link', { name: 'Inicio' }),
    sidebar.getByRole('button', { name: ABOUT }),
    sidebar.getByRole('link', { name: 'Otra' }),
    sidebar.getByRole('button', { name: 'Ana' }),
  ]

  for (const [i, element] of order.slice(1).entries())
    expect(precedes(order[i] as HTMLElement, element), element.textContent ?? '').toBe(true)
})

it.fails('@id:companies-196-2 the side menu holds the top row at 44 px with «Inicio» and ⓘ before the list and the user', async () => {
  await renderShell({ planned: true })

  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))

  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const home = within(dialog).getByRole('link', { name: 'Inicio' })
  const about = within(dialog).getByRole('button', { name: ABOUT })
  expect(home.className.split(/\s+/)).toContain('h-11')
  expect(within(dialog).queryByText(/Ctrl/)).toBeNull()
  expect(precedes(home, about)).toBe(true)
  expect(precedes(about, within(dialog).getByRole('link', { name: 'Otra' }))).toBe(true)
  expect(precedes(about, within(dialog).getByRole('button', { name: 'Ana' }))).toBe(true)
  expect(within(dialog).queryByRole('button', { name: LABELS.unpin })).toBeNull()
})

it.fails('@id:companies-446-6 on a phone, in Inicio, «Inicio» and ⓘ come first in the order of the menu, before the list and the user', async () => {
  await renderShell({ planned: true })

  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))

  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const stops = [...dialog.querySelectorAll<HTMLElement>('a[href], button')]
  const names = stops.map((stop) => stop.getAttribute('aria-label') ?? stop.textContent)
  expect(within(dialog).getByRole('link', { name: 'Inicio' }).getAttribute('aria-current')).toBe(
    'page',
  )
  expect(names.indexOf('Inicio')).toBeLessThan(names.indexOf(ABOUT))
  // After the close button and the company, the top row is the next thing.
  expect(names.indexOf(ABOUT)).toBeLessThan(names.indexOf('Otra'))
})

it.fails('@id:companies-446-6 the menu of ⓘ opens below its button on a phone', async () => {
  await renderShell({ planned: true })
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })

  fireEvent.keyDown(within(dialog).getByRole('button', { name: ABOUT }), { key: 'Enter' })

  const menu = await screen.findByRole('menu')
  expect(menu.getAttribute('data-side')).toBe('bottom')
})

it.fails('@id:companies-446-1 floating, the rail shows the same row with «Inicio» and its text', async () => {
  vi.useFakeTimers()
  await renderShell({ planned: true, collapsed: true })

  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  act(() => vi.advanceTimersByTime(300))

  expect(floating()).toBe(true)
  expect(
    within(within(rail()).getByRole('link', { name: 'Inicio' })).getByText('Inicio').className,
  ).not.toContain('sr-only')
})
