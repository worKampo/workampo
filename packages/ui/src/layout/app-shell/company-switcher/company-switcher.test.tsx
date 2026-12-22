import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { layOutText, rail } from '../test-support/_shared/fixtures.test-support'
import {
  CURRENT,
  companyButton,
  openWithKeyboard,
  pressWithMouse,
  ROWS,
  renderSwitcher,
  rowNamed,
  rowsOf,
  SWITCHER_LABELS,
  watchLinkClicks,
} from './company-switcher.test-support'

// Ticket #447: the company switcher of the sidebar and the rail (desktop, ≥ 1024). The rows and their roles
// come from the app; the switcher shows them, marks the current one and lets the person go to another.

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('@id:companies-447-2 the company is a menu button with «⌄» after its name, no longer a link', async () => {
  await renderSwitcher()

  const button = companyButton()

  expect(button.tagName).toBe('BUTTON')
  expect(button.getAttribute('aria-haspopup')).toBe('menu')
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(button.hasAttribute('href')).toBe(false)
  expect(within(button).getByText(CURRENT).getAttribute('dir')).toBe('auto')
  const chevron = button.querySelector('[data-slot="chevron"]')
  expect(chevron?.getAttribute('aria-hidden')).toBe('true')
  expect(button.textContent).not.toContain('Propietario')
  expect(screen.queryAllByRole('link', { name: new RegExp(CURRENT) })).toHaveLength(0)
})

it('@id:companies-447-2 the button keeps its tooltip «name · role»', async () => {
  layOutText({ cut: false })
  await renderSwitcher()

  fireEvent.focus(companyButton())

  expect((await screen.findByRole('tooltip')).textContent).toBe(`${CURRENT} · Propietario`)
})

it('@id:companies-447-2 opened, it lists each company with its name and my role in it, and the current one checked', async () => {
  await renderSwitcher()

  const { button, menu } = await openWithKeyboard()

  expect(button.getAttribute('aria-expanded')).toBe('true')
  const rows = rowsOf(menu)
  expect(rows.map((row) => row.textContent)).toEqual([
    expect.stringContaining('Clínica Norte'),
    expect.stringContaining(CURRENT),
    expect.stringContaining('Sol Bakery'),
  ])
  for (const [i, role] of ['Administrador', 'Propietario', 'Miembro'].entries())
    expect(
      within(rows[i] as HTMLElement)
        .getByText(role)
        .getAttribute('dir'),
    ).toBe('auto')
  expect(rows.map((row) => row.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
})

it('@id:companies-447-2 offers no way to create a company, nor any other action: only companies', async () => {
  await renderSwitcher()

  const { menu } = await openWithKeyboard()

  expect(within(menu).queryByText(/crear|nueva/i)).toBeNull()
  expect(within(menu).queryAllByRole('menuitem')).toHaveLength(0)
  expect(within(menu).queryAllByRole('link')).toHaveLength(0)
  expect(rowsOf(menu)).toHaveLength(ROWS.length)
})

it('@id:companies-447-2 a row whose role did not arrive shows the name alone', async () => {
  await renderSwitcher({
    rows: [
      { ...(ROWS[1] as (typeof ROWS)[number]) },
      { key: 'half', name: 'Half Created', avatar: null, href: '/c/half' },
    ],
  })

  const { menu } = await openWithKeyboard()

  expect(rowNamed(menu, 'Half Created').textContent?.trim()).toBe('Half Created')
})

it('@id:companies-447-1 each row is a link to its company, so a click with Ctrl opens it in another tab', async () => {
  const clicks = watchLinkClicks()
  await renderSwitcher()
  const { menu } = await openWithKeyboard()

  const other = rowNamed(menu, 'Sol Bakery')
  expect(other.tagName).toBe('A')
  expect(other.getAttribute('href')).toBe('/c/sol-bakery')
  fireEvent.click(other, { ctrlKey: true })

  expect(clicks).toEqual([{ href: '/c/sol-bakery', navigated: true }])
})

it('@id:companies-447-1 choosing another company leaves the navigation to its link and closes the menu', async () => {
  const clicks = watchLinkClicks()
  const onClick = vi.fn()
  await renderSwitcher({
    rows: ROWS.map((row) => (row.name === 'Clínica Norte' ? { ...row, onClick } : row)),
  })
  const { menu } = await openWithKeyboard()

  fireEvent.click(rowNamed(menu, 'Clínica Norte'))

  expect(onClick).toHaveBeenCalledTimes(1)
  expect(clicks).toEqual([{ href: '/c/clinica-norte', navigated: true }])
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
})

it('@id:companies-447-2 choosing the current company closes the menu and does not navigate', async () => {
  const clicks = watchLinkClicks()
  await renderSwitcher()
  const { menu } = await openWithKeyboard()

  fireEvent.click(rowNamed(menu, CURRENT))

  expect(clicks).toEqual([{ href: '/c/northwind-logistics', navigated: false }])
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
})

it('@id:companies-447-1 a click with Ctrl on the current company still opens it in another tab', async () => {
  const clicks = watchLinkClicks()
  await renderSwitcher()
  const { menu } = await openWithKeyboard()

  fireEvent.click(rowNamed(menu, CURRENT), { ctrlKey: true })

  expect(clicks).toEqual([{ href: '/c/northwind-logistics', navigated: true }])
})

it('@id:companies-447-2 with a single company it opens all the same, with its row checked', async () => {
  const [, only] = ROWS
  await renderSwitcher({ rows: only ? [only] : [] })

  const { menu } = await openWithKeyboard()

  expect(rowsOf(menu).map((row) => row.getAttribute('aria-checked'))).toEqual(['true'])
})

it('@id:companies-447-2 Enter opens it with the focus on the current company, not the first row', async () => {
  await renderSwitcher()

  const { menu } = await openWithKeyboard('Enter')

  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, CURRENT)))
})

it('@id:companies-447-2 Space opens it too, on the current company', async () => {
  await renderSwitcher()

  const { menu } = await openWithKeyboard(' ')

  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, CURRENT)))
})

it('@id:companies-447-2 the arrows, Home and End move between the companies', async () => {
  await renderSwitcher()
  const { menu } = await openWithKeyboard()
  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, CURRENT)))

  fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowDown' })
  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, 'Sol Bakery')))
  fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Home' })
  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, 'Clínica Norte')))
  fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' })
  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, 'Sol Bakery')))
  fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowUp' })
  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, CURRENT)))
})

it('@id:companies-447-2 Escape closes it and gives the focus back to the company', async () => {
  await renderSwitcher()
  const { button, menu } = await openWithKeyboard()

  fireEvent.keyDown(menu, { key: 'Escape' })

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  expect(document.activeElement).toBe(button)
  expect(button.getAttribute('aria-expanded')).toBe('false')
})

it('@id:companies-447-2 Tab closes it', async () => {
  await renderSwitcher()
  const { menu } = await openWithKeyboard()
  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, CURRENT)))

  fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Tab' })

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
})

it('@id:companies-447-2 the app learns when it opens, to ask for the list', async () => {
  const onOpenChange = vi.fn()
  await renderSwitcher({ onOpenChange })

  const { menu } = await openWithKeyboard()
  fireEvent.keyDown(menu, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

  expect(onOpenChange.mock.calls).toEqual([[true], [false]])
})

it('@id:companies-447-2 while the list loads it shows three skeleton rows and no company', async () => {
  await renderSwitcher({ rows: undefined, loading: true })

  const { menu } = await openWithKeyboard()

  expect(menu.getAttribute('aria-busy')).toBe('true')
  expect(menu.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(3)
  expect(within(menu).queryAllByRole('menuitemradio')).toHaveLength(0)
})

it('@id:companies-447-2 a list that does not arrive says so, and «Reintentar» asks again', async () => {
  const onRetry = vi.fn()
  await renderSwitcher({ rows: undefined, error: true, onRetry })

  const { menu } = await openWithKeyboard()

  expect(within(menu).getByText(SWITCHER_LABELS.loadError)).toBeTruthy()
  expect(within(menu).getByRole('status').textContent).toContain(SWITCHER_LABELS.loadError)
  expect(within(menu).queryAllByRole('menuitemradio')).toHaveLength(0)
  const retry = within(menu).getByText(SWITCHER_LABELS.retry).closest('button, [role="menuitem"]')
  if (!(retry instanceof HTMLElement)) throw new Error('«Reintentar» is not a control')
  fireEvent.click(retry)
  expect(onRetry).toHaveBeenCalledTimes(1)
})

it('@id:companies-447-2 after «Reintentar» brings the list, the focus goes to the current company', async () => {
  const { update } = await renderSwitcher({ rows: undefined, error: true })
  const { menu } = await openWithKeyboard()
  const retry = within(menu).getByRole('menuitem', { name: SWITCHER_LABELS.retry })
  act(() => retry.focus())
  fireEvent.click(retry)

  update({ rows: ROWS, error: false })

  await waitFor(() => expect(document.activeElement).toBe(rowNamed(menu, CURRENT)))
})

it('@id:companies-447-2 a list without the current company shows what came, with no ✓', async () => {
  await renderSwitcher({ rows: ROWS.filter((row) => !row.current) })

  const { menu } = await openWithKeyboard()

  expect(rowsOf(menu).map((row) => row.getAttribute('aria-checked'))).toEqual(['false', 'false'])
})

it('a long name is read whole in the accessible name of its row', async () => {
  const name = 'Cooperativa de Transportes y Logística del Noroeste Peninsular, Sociedad Anónima'
  await renderSwitcher({
    rows: [...ROWS, { key: 'long', name, role: 'Lector', avatar: null, href: '/c/long' }],
  })

  const { menu } = await openWithKeyboard()

  // The whole name, not a prefix of it: a cut accessible name would fail here.
  const row = within(menu).getByRole('menuitemradio', {
    name: (accessible) => accessible.startsWith(name),
  })
  expect(within(row).getByText(name).className).toMatch(/truncate/)
})

it('@id:companies-447-2 on the sidebar its menu hangs below the header', async () => {
  await renderSwitcher()

  const { menu } = await openWithKeyboard()

  expect(menu.getAttribute('data-side')).toBe('bottom')
})

it('@id:companies-447-2 on the rail the avatar has no «⌄» and its menu opens beside it, to the right', async () => {
  await renderSwitcher({ collapsed: true })
  const button = within(rail()).getByRole('button', { name: new RegExp(CURRENT) })
  expect(button.getAttribute('aria-haspopup')).toBe('menu')
  expect(button.querySelector('[data-slot="chevron"]')).toBeNull()

  pressWithMouse(button)

  // Opening a menu floats the rail open; the switcher still opens beside the avatar that was pressed.
  const menu = await screen.findByRole('menu')
  expect(menu.getAttribute('data-side')).toBe('right')
  expect(rowsOf(menu)).toHaveLength(ROWS.length)
})

it('@id:companies-447-2 the list scrolls inside the menu, capped by the menu-list-height utility (20rem, and the window height)', async () => {
  await renderSwitcher()

  const { menu } = await openWithKeyboard()
  const list = within(menu).getByRole('group', { name: SWITCHER_LABELS.list })

  expect(list.className).toContain('overflow-y-auto')
  expect(list.className).toContain('menu-list-height')
})
