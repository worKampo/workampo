import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Ticket 294, first wave. Contract of `useToastLifecycle()` from './toast.hook' (what ToastProvider
// shows), returning:
//   shown: { id, tone, text, action? } | undefined   the toast on screen
//   show(message)                                    replaces the shown toast; { tone, text, action? }
//   hide()                                           hides it
//   setPointerOn(boolean), setFocusOn(boolean)       holds: it stays while either is on
// Esc on `window` hides it. A new or hidden toast starts with no hold.
// The module does not exist yet and Vite fails on a missing literal import, so it is loaded by a
// variable. The implementer replaces `load` with `import { useToastLifecycle } from './toast.hook'`
// and turns `it.fails` into `it`.
const HOOK_MODULE = './toast.hook'
const load = () => import(/* @vite-ignore */ HOOK_MODULE)

async function renderLifecycle() {
  const { useToastLifecycle } = await load()
  return renderHook(() => useToastLifecycle())
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('the lifecycle of the toast shown', () => {
  it.fails('shows nothing until show is called, then the message', async () => {
    const { result } = await renderLifecycle()
    expect(result.current.shown).toBeUndefined()

    act(() => result.current.show({ tone: 'success', text: 'Hecho' }))

    expect(result.current.shown).toMatchObject({ tone: 'success', text: 'Hecho' })
  })

  it.fails('hides a success after 4000 ms', async () => {
    const { result } = await renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Hecho' }))

    act(() => vi.advanceTimersByTime(3999))
    expect(result.current.shown).toBeDefined()
    act(() => vi.advanceTimersByTime(1))

    expect(result.current.shown).toBeUndefined()
  })

  it.fails('hides an error after 8000 ms', async () => {
    const { result } = await renderLifecycle()
    act(() => result.current.show({ tone: 'error', text: 'Falló' }))

    act(() => vi.advanceTimersByTime(7999))
    expect(result.current.shown).toBeDefined()
    act(() => vi.advanceTimersByTime(1))

    expect(result.current.shown).toBeUndefined()
  })

  it.fails('a new toast replaces the shown one and restarts the time', async () => {
    const { result } = await renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Uno' }))
    act(() => vi.advanceTimersByTime(3000))
    act(() => result.current.show({ tone: 'success', text: 'Dos' }))
    act(() => vi.advanceTimersByTime(3000))

    expect(result.current.shown?.text).toBe('Dos')
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.shown).toBeUndefined()
  })

  it.fails('stays while the pointer is on it', async () => {
    const { result } = await renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Hecho' }))

    act(() => result.current.setPointerOn(true))
    act(() => vi.advanceTimersByTime(60_000))
    expect(result.current.shown).toBeDefined()

    act(() => result.current.setPointerOn(false))
    act(() => vi.advanceTimersByTime(4000))
    expect(result.current.shown).toBeUndefined()
  })

  it.fails('stays while the focus is on it even after the pointer leaves', async () => {
    const { result } = await renderLifecycle()
    act(() => result.current.show({ tone: 'error', text: 'Falló' }))

    act(() => {
      result.current.setPointerOn(true)
      result.current.setFocusOn(true)
    })
    act(() => result.current.setPointerOn(false))
    act(() => vi.advanceTimersByTime(60_000))

    expect(result.current.shown).toBeDefined()
  })

  it.fails('Esc hides it, even when held', async () => {
    const { result } = await renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Hecho' }))
    act(() => result.current.setPointerOn(true))

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })

    expect(result.current.shown).toBeUndefined()
  })

  it.fails('a toast hidden while held does not hold the next one', async () => {
    const { result } = await renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Uno' }))
    act(() => result.current.setPointerOn(true))
    act(() => result.current.hide())

    act(() => result.current.show({ tone: 'success', text: 'Dos' }))
    act(() => vi.advanceTimersByTime(4000))

    expect(result.current.shown).toBeUndefined()
  })
})
