import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderShell } from './test-support/render.test-support'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('@id:companies-92-10 the skip link is the first stop and leads to the main content', async () => {
  await renderShell()

  const [first] = document.querySelectorAll<HTMLElement>('a[href], button')
  const main = screen.getByRole('main')

  expect(first?.textContent).toBe('Saltar al contenido')
  expect(first?.getAttribute('href')).toBe('#content')
  expect(main.id).toBe('content')
  expect(main.getAttribute('tabindex')).toBe('-1')
  expect(main.textContent).toContain('Contenido')
})

it('@id:companies-92-1 the navigation is named and only the current item is marked as such', async () => {
  await renderShell()

  const nav = screen.getByRole('navigation', { name: 'Principal' })

  expect(within(nav).getByRole('link', { name: 'Inicio' }).getAttribute('aria-current')).toBe(
    'page',
  )
  expect(within(nav).getByRole('link', { name: 'Otra' }).getAttribute('aria-current')).toBeNull()
  expect(screen.getByRole('button', { name: 'Ana' })).toBeTruthy()
})

it('@id:companies-92-1 the current item is marked with no ring and no shadow', async () => {
  await renderShell()

  const current = within(screen.getByRole('navigation')).getByRole('link', { name: 'Inicio' })

  expect(current.className).not.toMatch(/(^|\s)(ring|shadow)(-|\s|$)/)
})

it('@id:companies-92-1 the current item takes the text colour, not the muted one', async () => {
  await renderShell()

  const classes = within(screen.getByRole('navigation'))
    .getByRole('link', { name: 'Inicio' })
    .className.split(/\s+/)

  expect(classes).toContain('text-text')
  expect(classes).not.toContain('text-text-1')
})

it('@id:companies-92-6 the menu button opens a modal side menu with the focus on the company', async () => {
  await renderShell()

  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))

  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const company = within(dialog).getByRole('link', { name: /Northwind Logistics/ })
  expect(within(dialog).getByRole('link', { name: 'Inicio' })).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(company))
})

// The page behind is inert through showModal, which jsdom lacks: csp-overlays.e2e.ts proves the trap.
it('@id:companies-92-6 the side menu is a modal dialog, which keeps the focus inside', async () => {
  const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
  await renderShell()

  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))

  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  expect(showModal).toHaveBeenCalledOnce()
  expect(showModal.mock.contexts[0]).toBe(dialog)
})

it('@id:companies-92-6 Esc closes the side menu and the focus goes back to the menu button', async () => {
  await renderShell()
  const open = screen.getByRole('button', { name: 'Abrir menú' })
  fireEvent.click(open)
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })

  // The browser turns Esc into the dialog's cancel event; jsdom does not.
  fireEvent(dialog, new Event('cancel', { cancelable: true }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(document.activeElement).toBe(open)
})

it('@id:companies-92-6 a click on the scrim closes the side menu, a click on the panel does not', async () => {
  await renderShell()
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })

  fireEvent.click(within(dialog).getByRole('navigation'))
  expect(screen.getByRole('dialog')).toBe(dialog)
  // A click on the backdrop reaches the dialog element itself.
  fireEvent.click(dialog)

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('@id:companies-92-6 the close button and choosing an item close the side menu', async () => {
  await renderShell()
  const open = screen.getByRole('button', { name: 'Abrir menú' })

  fireEvent.click(open)
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cerrar menú' }),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(open)
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('link', { name: 'Inicio' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('the current item has an edge mark and no background; others show a softer mark on hover (ticket 215)', async () => {
  await renderShell()

  const nav = within(screen.getByRole('navigation'))
  const current = nav.getByRole('link', { name: 'Inicio' }).className.split(/\s+/)
  const other = nav.getByRole('link', { name: 'Otra' }).className.split(/\s+/)

  expect(current).toEqual(expect.arrayContaining(['after:border-e-3', 'after:border-ui']))
  expect(other).toEqual(
    expect.arrayContaining(['hover:after:border-e-3', 'hover:after:border-nav-mark']),
  )
  expect(other).not.toContain('after:border-e-3')
  for (const classes of [current, other]) expect(classes.join(' ')).not.toMatch(/(^| )(hover:)?bg-/)
})
