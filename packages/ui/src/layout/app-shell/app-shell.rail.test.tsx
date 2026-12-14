import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../../overlays/overlays'
import { UserButton } from './items/user-button'
import {
  companyLink,
  floating,
  LABELS,
  precedes,
  rail,
  tabTo,
} from './test-support/fixtures.test-support'
import { renderShell } from './test-support/render.test-support'

// The rail's hover delay, in ms.
const DELAY = 300

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

// A browser's mouse click: the pointer goes down before the focus moves.
function clickWithMouse(element: HTMLElement) {
  fireEvent.pointerDown(element, { pointerType: 'mouse', button: 0 })
  fireEvent.mouseDown(element)
  act(() => element.focus())
  fireEvent.pointerUp(element, { pointerType: 'mouse', button: 0 })
  fireEvent.mouseUp(element)
  fireEvent.click(element)
}

function accountMenu() {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button type="button">Ana</button>
      </MenuTrigger>
      <MenuContent aria-label="Cuenta">
        <MenuItem>Cerrar sesión</MenuItem>
      </MenuContent>
    </Menu>
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

// Ticket #446: the header button is «Soltar menú lateral», no longer «Plegar menú lateral».
it.fails('@id:companies-92-7 releasing the menu asks for the rail', async () => {
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })

  fireEvent.click(screen.getByRole('button', { name: LABELS.unpin }))

  expect(onCollapsedChange).toHaveBeenCalledWith(true)
})

it('@id:companies-92-7 in the rail the items show no tooltip', async () => {
  await renderShell({ collapsed: true })
  const item = within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('link', {
    name: 'Inicio',
  })

  fireEvent.focus(item)
  await act(async () => {})

  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('@id:companies-92-7 in the rail the company link shows no tooltip', async () => {
  await renderShell({ collapsed: true })

  fireEvent.focus(companyLink(/Northwind Logistics/))
  await act(async () => {})

  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('@id:companies-92-7 in the rail the user button shows no tooltip', async () => {
  await renderShell({
    collapsed: true,
    user: <UserButton avatar={null} name={undefined} email="ana@northwind.test" />,
  })

  fireEvent.focus(screen.getByRole('button', { name: 'ana@northwind.test' }))
  await act(async () => {})

  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('@id:companies-92-7 in the open sidebar the items show no tooltip', async () => {
  await renderShell()
  const item = within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('link', {
    name: 'Inicio',
  })

  fireEvent.focus(item)

  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('@id:companies-196-1 a mouse resting 300 ms on the rail floats it with «Fijar», and leaving folds it 300 ms later', async () => {
  vi.useFakeTimers()
  const onCollapsedChange = vi.fn()
  await renderShell({ collapsed: true, onCollapsedChange })

  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(DELAY - 1)
  expect(floating()).toBe(false)
  wait(1)
  expect(floating()).toBe(true)
  fireEvent.pointerLeave(rail(), { pointerType: 'mouse' })
  wait(DELAY - 1)
  expect(floating()).toBe(true)
  wait(1)

  expect(floating()).toBe(false)
  expect(onCollapsedChange).not.toHaveBeenCalled()
})

it('@id:companies-196-1 a touch on the rail never floats it', async () => {
  vi.useFakeTimers()
  await renderShell({ collapsed: true })

  fireEvent.pointerEnter(rail(), { pointerType: 'touch' })
  wait(DELAY * 3)

  expect(floating()).toBe(false)
})

it.fails('@id:companies-196-1 «Fijar» pins the floating rail, which then offers «Soltar», and leaving it folds nothing', async () => {
  vi.useFakeTimers()
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, collapsed: true, onCollapsedChange })
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(DELAY)

  fireEvent.click(screen.getByRole('button', { name: LABELS.pin }))
  fireEvent.pointerLeave(rail(), { pointerType: 'mouse' })
  wait(DELAY * 3)

  expect(onCollapsedChange.mock.calls).toEqual([[false]])
  expect(screen.getByRole('button', { name: LABELS.unpin })).toBeTruthy()
  expect(floating()).toBe(false)
})

it('@id:companies-196-1 the keyboard focus entering the rail floats it at once, and leaving it folds it', async () => {
  await renderShell({ collapsed: true })

  tabTo(companyLink(/Northwind Logistics/))
  expect(floating()).toBe(true)
  tabTo(screen.getByRole('main'))

  expect(floating()).toBe(false)
})

it('@id:companies-196-1 Esc folds the rail, which stays folded while the focus stays in it', async () => {
  await renderShell({ collapsed: true })
  tabTo(companyLink(/Northwind Logistics/))
  expect(floating()).toBe(true)

  fireEvent.keyDown(companyLink(/Northwind Logistics/), { key: 'Escape' })
  expect(floating()).toBe(false)
  tabTo(within(screen.getByRole('navigation')).getByRole('link', { name: 'Inicio' }))
  expect(floating()).toBe(false)
  tabTo(screen.getByRole('main'))
  tabTo(companyLink(/Northwind Logistics/))

  expect(floating()).toBe(true)
})

it.fails('@id:companies-196-1 a mouse click on «Soltar» keeps the focus on the button, yet the rail folds 300 ms after the mouse leaves', async () => {
  vi.useFakeTimers()
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })

  clickWithMouse(screen.getByRole('button', { name: LABELS.unpin }))
  expect(onCollapsedChange).toHaveBeenCalledWith(true)
  // The mouse is still on the rail: it floats, and the same button now offers to pin.
  expect(document.activeElement).toBe(screen.getByRole('button', { name: LABELS.pin }))
  fireEvent.pointerLeave(rail(), { pointerType: 'mouse' })
  wait(DELAY)

  expect(floating()).toBe(false)
})

it('@id:companies-196-1 a menu open inside the rail keeps it floating, and closing it with a click folds it', async () => {
  vi.useFakeTimers()
  await renderShell({ collapsed: true, user: accountMenu() })
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(DELAY)

  fireEvent.pointerDown(screen.getByRole('button', { name: 'Ana' }), {
    pointerType: 'mouse',
    button: 0,
  })
  expect(screen.getByRole('menu')).toBeTruthy()
  fireEvent.pointerLeave(rail(), { pointerType: 'mouse' })
  wait(DELAY * 3)
  expect(floating()).toBe(true)
  fireEvent.pointerDown(document.body, { pointerType: 'mouse', button: 0 })
  wait(DELAY)

  expect(screen.queryByRole('menu')).toBeNull()
  expect(floating()).toBe(false)
})

it('@id:companies-196-1 Esc with the account menu open closes only the menu, and a second Esc folds the rail', async () => {
  await renderShell({ collapsed: true, user: accountMenu() })
  const account = screen.getByRole('button', { name: 'Ana' })
  tabTo(account)
  fireEvent.keyDown(account, { key: 'Enter' })
  const menu = await screen.findByRole('menu')

  fireEvent.keyDown(menu, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  expect(floating()).toBe(true)
  fireEvent.keyDown(document.activeElement ?? account, { key: 'Escape' })

  expect(floating()).toBe(false)
})

it('@id:companies-196-1 leaving the page with the rail about to float raises nothing', async () => {
  vi.useFakeTimers()
  const errors = vi.spyOn(console, 'error')
  const { unmount } = await renderShell({ collapsed: true })
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })

  unmount()
  wait(DELAY * 3)

  expect(errors).not.toHaveBeenCalled()
})

it('@id:companies-196-1 on a touch screen «Desplegar» sits under the company and floats the rail, without pinning it', async () => {
  const onCollapsedChange = vi.fn()
  await renderShell({ collapsed: true, onCollapsedChange })
  const expand = within(rail()).getByRole('button', { name: LABELS.expand })
  expect(precedes(companyLink(/Northwind Logistics/), expand)).toBe(true)
  expect(precedes(expand, screen.getByRole('navigation'))).toBe(true)

  fireEvent.click(expand)

  expect(floating()).toBe(true)
  expect(onCollapsedChange).not.toHaveBeenCalled()
})

for (const [pointerType, folds] of [
  ['touch', true],
  ['mouse', false],
] as const) {
  it(`@id:companies-196-1 choosing an item with ${pointerType} in the rail «Desplegar» opened ${folds ? 'folds' : 'keeps'} it`, async () => {
    await renderShell({ collapsed: true })
    const tap = (element: HTMLElement) => {
      fireEvent.pointerDown(element, { pointerType })
      fireEvent.click(element)
    }

    tap(within(rail()).getByRole('button', { name: LABELS.expand }))
    tap(within(rail()).getByRole('link', { name: 'Otra' }))

    expect(floating()).toBe(!folds)
  })
}
