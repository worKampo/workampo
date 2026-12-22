import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { floating, LABELS, rail, wait } from '../test-support/_shared/fixtures.test-support'
import { renderShell } from '../test-support/_shared/render.test-support'

// Ticket #446: the header button (unpin, pin, unfold) and Ctrl + \ .

const DELAY = 300

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const press = (init: KeyboardEventInit) => fireEvent.keyDown(document.body, init)
const CTRL = { key: '\\', code: 'Backslash', ctrlKey: true }

it('@id:companies-446-4 the pinned menu is released with the crossed pin, and floats with the pin to fix it again', async () => {
  vi.useFakeTimers()
  const onCollapsedChange = vi.fn()
  renderShell({ onCollapsedChange })

  fireEvent.click(screen.getByRole('button', { name: LABELS.unpin }))
  expect(onCollapsedChange).toHaveBeenLastCalledWith(true)
  expect(floating()).toBe(false)
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(DELAY)
  expect(floating()).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: LABELS.pin }))

  expect(onCollapsedChange).toHaveBeenLastCalledWith(false)
  expect(screen.getByRole('button', { name: LABELS.unpin })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Plegar menú lateral' })).toBeNull()
})

it('@id:companies-446-4 the header button has one name per state, and the old «Plegar» is gone', async () => {
  renderShell()
  expect(screen.getByRole('button', { name: LABELS.unpin })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Plegar menú lateral' })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: LABELS.unpin }))

  // Folded with no mouse (touch on a desktop): «Desplegar» opens the rail without pinning it.
  expect(within(rail()).getByRole('button', { name: LABELS.expand })).toBeTruthy()
  expect(screen.queryByRole('button', { name: LABELS.unpin })).toBeNull()
})

it('@id:companies-446-4 the header button names its shortcut for assistive technology and in its tooltip', async () => {
  renderShell()
  const unpin = screen.getByRole('button', { name: LABELS.unpin })

  expect(unpin.getAttribute('aria-keyshortcuts')).toBe('Control+\\')
  fireEvent.focus(unpin)
  expect((await screen.findByRole('tooltip')).textContent).toBe(
    `${LABELS.unpin} · ${LABELS.shortcut}`,
  )
})

it('@id:companies-446-4 the floating pin names the same shortcut', async () => {
  vi.useFakeTimers()
  renderShell({ collapsed: true })
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(DELAY)

  const pin = screen.getByRole('button', { name: LABELS.pin })

  expect(pin.getAttribute('aria-keyshortcuts')).toBe('Control+\\')
})

it('@id:companies-446-4 Ctrl + \\ releases the menu and, pressed again, pins it', async () => {
  const onCollapsedChange = vi.fn()
  renderShell({ onCollapsedChange })

  press(CTRL)
  expect(onCollapsedChange.mock.calls).toEqual([[true]])
  press(CTRL)

  expect(onCollapsedChange.mock.calls).toEqual([[true], [false]])
})

it('@id:companies-446-4 on a Spanish keyboard the physical key (ç) works, and so does ⌘ on a Mac', async () => {
  const onCollapsedChange = vi.fn()
  renderShell({ onCollapsedChange })

  press({ key: 'ç', code: 'Backslash', ctrlKey: true })
  press({ key: '\\', code: 'Backslash', metaKey: true })

  expect(onCollapsedChange.mock.calls).toEqual([[true], [false]])
})

it('@id:companies-446-4 AltGr and the key, which types the backslash, does not fold the menu', async () => {
  const onCollapsedChange = vi.fn()
  renderShell({ onCollapsedChange })

  // Windows reports AltGr as Ctrl + Alt.
  press({ key: '\\', code: 'Backslash', ctrlKey: true, altKey: true })
  press({ key: '\\', code: 'Backslash', altKey: true })

  expect(onCollapsedChange).not.toHaveBeenCalled()
})

it('@id:companies-446-4 the key alone, or Shift + the key, does not fold the menu', async () => {
  const onCollapsedChange = vi.fn()
  renderShell({ onCollapsedChange })

  press({ key: '\\', code: 'Backslash' })
  press({ key: '|', code: 'Backslash', shiftKey: true })
  press({ key: 'a', code: 'KeyA', ctrlKey: true })

  expect(onCollapsedChange).not.toHaveBeenCalled()
})

it('@id:companies-446-4 with the side menu of a phone open, Ctrl + \\ does nothing', async () => {
  const onCollapsedChange = vi.fn()
  renderShell({ onCollapsedChange })
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  await screen.findByRole('dialog', { name: 'Menú' })

  press(CTRL)

  expect(onCollapsedChange).not.toHaveBeenCalled()
})

it('@id:companies-446-4 leaving the page removes the listener', async () => {
  const onCollapsedChange = vi.fn()
  const { unmount } = renderShell({ onCollapsedChange })
  press(CTRL)
  expect(onCollapsedChange).toHaveBeenCalledTimes(1)

  unmount()
  act(() => press(CTRL))

  expect(onCollapsedChange).toHaveBeenCalledTimes(1)
})

it('@id:companies-446-4 with a modal dialog open anywhere on the page, Ctrl + \\ does nothing', async () => {
  const onCollapsedChange = vi.fn()
  renderShell({ onCollapsedChange })
  // jsdom has no modal dialogs: the page shows one as an open <dialog> that showModal would have opened.
  const dialog = document.createElement('dialog')
  dialog.setAttribute('open', '')
  document.body.append(dialog)

  press(CTRL)
  dialog.remove()

  expect(onCollapsedChange).not.toHaveBeenCalled()
})

// jsdom reports no Mac: the platform is faked with the getter that the shell reads, `navigator.platform`.
it('@id:companies-446-4 on a Mac the button reads «⌘ \\» and ⌘ + \\ is its key', async () => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  renderShell()
  const unpin = screen.getByRole('button', { name: LABELS.unpin })

  expect(unpin.getAttribute('aria-keyshortcuts')).toBe('Meta+\\')
  fireEvent.focus(unpin)
  expect((await screen.findByRole('tooltip')).textContent).toBe(`${LABELS.unpin} · ⌘ \\`)
})

// Ticket #446 review: on a hover device the hidden «Soltar» takes no width; the name is cut only while it shows.
it('@id:companies-446-4 the hidden «Soltar» leaves the row on hover devices, and the name makes room only while it shows', () => {
  renderShell()
  const button = screen.getByRole('button', { name: LABELS.unpin })
  expect(button.className).toContain('can-hover:absolute')
  expect(button.className).toContain('can-hover:end-0')
  const name = button.closest('.relative')?.firstElementChild
  expect(name?.className).toContain('can-hover:group-hover/sidebar:pe-10')
  expect(name?.className).toContain('can-hover:group-focus-within/sidebar:pe-10')
})

it('@id:companies-446-4 holding Ctrl + \\ toggles the menu once: the repeats of the key are ignored', async () => {
  const onCollapsedChange = vi.fn()
  renderShell({ onCollapsedChange })

  press(CTRL)
  press({ ...CTRL, repeat: true })
  press({ ...CTRL, repeat: true })

  expect(onCollapsedChange).toHaveBeenCalledTimes(1)
})
