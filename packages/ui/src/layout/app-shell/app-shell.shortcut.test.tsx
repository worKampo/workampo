import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { floating, LABELS, rail, wait } from './test-support/fixtures.test-support'
import { renderShell } from './test-support/render.test-support'

// Ticket #446: the header button (unpin, pin, unfold) and Ctrl + \ . Planned shell, `it.fails` until built.

const DELAY = 300

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const press = (init: KeyboardEventInit) => fireEvent.keyDown(document.body, init)
const CTRL = { key: '\\', code: 'Backslash', ctrlKey: true }

it.fails('@id:companies-446-4 the pinned menu is released with the crossed pin, and floats with the pin to fix it again', async () => {
  vi.useFakeTimers()
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })

  fireEvent.click(screen.getByRole('button', { name: LABELS.unpin }))
  expect(onCollapsedChange).toHaveBeenLastCalledWith(true)
  expect(floating()).toBe(false)
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(DELAY)
  expect(floating()).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: LABELS.pin }))

  expect(onCollapsedChange).toHaveBeenLastCalledWith(false)
  expect(screen.getByRole('button', { name: LABELS.unpin })).toBeTruthy()
  expect(screen.queryByRole('button', { name: LABELS.collapse })).toBeNull()
})

it.fails('@id:companies-446-4 the header button has one name per state, and the old «Plegar» is gone', async () => {
  await renderShell({ planned: true })
  expect(screen.getByRole('button', { name: LABELS.unpin })).toBeTruthy()
  expect(screen.queryByRole('button', { name: LABELS.collapse })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: LABELS.unpin }))

  // Folded with no mouse (touch on a desktop): «Desplegar» opens the rail without pinning it.
  expect(within(rail()).getByRole('button', { name: LABELS.expand })).toBeTruthy()
  expect(screen.queryByRole('button', { name: LABELS.unpin })).toBeNull()
})

it.fails('@id:companies-446-4 the header button names its shortcut for assistive technology and in its tooltip', async () => {
  await renderShell({ planned: true })
  const unpin = screen.getByRole('button', { name: LABELS.unpin })

  expect(unpin.getAttribute('aria-keyshortcuts')).toBe('Control+\\')
  fireEvent.focus(unpin)
  expect((await screen.findByRole('tooltip')).textContent).toBe(
    `${LABELS.unpin} · ${LABELS.shortcut}`,
  )
})

it.fails('@id:companies-446-4 the floating pin names the same shortcut', async () => {
  vi.useFakeTimers()
  await renderShell({ planned: true, collapsed: true })
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(DELAY)

  const pin = screen.getByRole('button', { name: LABELS.pin })

  expect(pin.getAttribute('aria-keyshortcuts')).toBe('Control+\\')
})

it.fails('@id:companies-446-4 Ctrl + \\ releases the menu and, pressed again, pins it', async () => {
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })

  press(CTRL)
  expect(onCollapsedChange.mock.calls).toEqual([[true]])
  press(CTRL)

  expect(onCollapsedChange.mock.calls).toEqual([[true], [false]])
})

it.fails('@id:companies-446-4 on a Spanish keyboard the physical key (ç) works, and so does ⌘ on a Mac', async () => {
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })

  press({ key: 'ç', code: 'Backslash', ctrlKey: true })
  press({ key: '\\', code: 'Backslash', metaKey: true })

  expect(onCollapsedChange.mock.calls).toEqual([[true], [false]])
})

it.fails('@id:companies-446-4 AltGr and the key, which types the backslash, does not fold the menu', async () => {
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })

  // Windows reports AltGr as Ctrl + Alt.
  press({ key: '\\', code: 'Backslash', ctrlKey: true, altKey: true })
  press({ key: '\\', code: 'Backslash', altKey: true })

  expect(onCollapsedChange).not.toHaveBeenCalled()
})

it.fails('@id:companies-446-4 the key alone, or Shift + the key, does not fold the menu', async () => {
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })

  press({ key: '\\', code: 'Backslash' })
  press({ key: '|', code: 'Backslash', shiftKey: true })
  press({ key: 'a', code: 'KeyA', ctrlKey: true })

  expect(onCollapsedChange).not.toHaveBeenCalled()
})

it.fails('@id:companies-446-4 with the side menu of a phone open, Ctrl + \\ does nothing', async () => {
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  await screen.findByRole('dialog', { name: 'Menú' })

  press(CTRL)

  expect(onCollapsedChange).not.toHaveBeenCalled()
})

it.fails('@id:companies-446-4 leaving the page removes the listener', async () => {
  const onCollapsedChange = vi.fn()
  const { unmount } = await renderShell({ planned: true, onCollapsedChange })
  press(CTRL)
  expect(onCollapsedChange).toHaveBeenCalledTimes(1)

  unmount()
  act(() => press(CTRL))

  expect(onCollapsedChange).toHaveBeenCalledTimes(1)
})

it.fails('@id:companies-446-4 with a modal dialog open anywhere on the page, Ctrl + \\ does nothing', async () => {
  const onCollapsedChange = vi.fn()
  await renderShell({ planned: true, onCollapsedChange })
  // jsdom has no modal dialogs: the page shows one as an open <dialog> that showModal would have opened.
  const dialog = document.createElement('dialog')
  dialog.setAttribute('open', '')
  document.body.append(dialog)

  press(CTRL)
  dialog.remove()

  expect(onCollapsedChange).not.toHaveBeenCalled()
})

// jsdom reports no Mac: the platform is faked with the getter that the shell reads, `navigator.platform`.
it.fails('@id:companies-446-4 on a Mac the button reads «⌘ \\» and ⌘ + \\ is its key', async () => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  await renderShell({ planned: true })
  const unpin = screen.getByRole('button', { name: LABELS.unpin })

  expect(unpin.getAttribute('aria-keyshortcuts')).toBe('Meta+\\')
  fireEvent.focus(unpin)
  expect((await screen.findByRole('tooltip')).textContent).toBe(`${LABELS.unpin} · ⌘ \\`)
})
