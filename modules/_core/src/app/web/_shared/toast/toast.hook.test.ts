import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useToastLifecycle } from './toast.hook'

// Ticket 294, first wave. Contract of `useToastLifecycle()` from './toast.hook' (what ToastProvider
// shows), returning:
//   shown: { id, tone, text, action? } | undefined   the toast on screen
//   show(message)                                    replaces the shown toast; { tone, text, action? }
//   hide()                                           hides it
//   setPointerOn(boolean), setFocusOn(boolean)       holds: it stays while either is on
// Esc on `window` hides it. A new or hidden toast starts with no hold.

function renderLifecycle() {
  return renderHook(() => useToastLifecycle())
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('the lifecycle of the toast shown', () => {
  it('shows nothing until show is called, then the message', () => {
    const { result } = renderLifecycle()
    expect(result.current.shown).toBeUndefined()

    act(() => result.current.show({ tone: 'success', text: 'Hecho' }))

    expect(result.current.shown).toMatchObject({ tone: 'success', text: 'Hecho' })
  })

  it('hides a success after 4000 ms', () => {
    const { result } = renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Hecho' }))

    act(() => vi.advanceTimersByTime(3999))
    expect(result.current.shown).toBeDefined()
    act(() => vi.advanceTimersByTime(1))

    expect(result.current.shown).toBeUndefined()
  })

  it('hides an error after 8000 ms', () => {
    const { result } = renderLifecycle()
    act(() => result.current.show({ tone: 'error', text: 'Falló' }))

    act(() => vi.advanceTimersByTime(7999))
    expect(result.current.shown).toBeDefined()
    act(() => vi.advanceTimersByTime(1))

    expect(result.current.shown).toBeUndefined()
  })

  it('a new toast replaces the shown one and restarts the time', () => {
    const { result } = renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Uno' }))
    act(() => vi.advanceTimersByTime(3000))
    act(() => result.current.show({ tone: 'success', text: 'Dos' }))
    act(() => vi.advanceTimersByTime(3000))

    expect(result.current.shown?.text).toBe('Dos')
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.shown).toBeUndefined()
  })

  it('stays while the pointer is on it', () => {
    const { result } = renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Hecho' }))

    act(() => result.current.setPointerOn(true))
    act(() => vi.advanceTimersByTime(60_000))
    expect(result.current.shown).toBeDefined()

    act(() => result.current.setPointerOn(false))
    act(() => vi.advanceTimersByTime(4000))
    expect(result.current.shown).toBeUndefined()
  })

  it('stays while the focus is on it even after the pointer leaves', () => {
    const { result } = renderLifecycle()
    act(() => result.current.show({ tone: 'error', text: 'Falló' }))

    act(() => {
      result.current.setPointerOn(true)
      result.current.setFocusOn(true)
    })
    act(() => result.current.setPointerOn(false))
    act(() => vi.advanceTimersByTime(60_000))

    expect(result.current.shown).toBeDefined()
  })

  it('Esc hides it, even when held', () => {
    const { result } = renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Hecho' }))
    act(() => result.current.setPointerOn(true))

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })

    expect(result.current.shown).toBeUndefined()
  })

  it('a toast hidden while held does not hold the next one', () => {
    const { result } = renderLifecycle()
    act(() => result.current.show({ tone: 'success', text: 'Uno' }))
    act(() => result.current.setPointerOn(true))
    act(() => result.current.hide())

    act(() => result.current.show({ tone: 'success', text: 'Dos' }))
    act(() => vi.advanceTimersByTime(4000))

    expect(result.current.shown).toBeUndefined()
  })
})
