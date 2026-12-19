import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadUseFiguresOpen } from '../test-support/planned.test-support'

// Ticket #395, «Cifras»: folded by default, open or folded is the person's preference, kept in `localStorage`
// under `wk.figures.<key>`. `state/use-figures-open.ts` does not exist yet, so each test is `it.fails` until T3.
afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('useFiguresOpen', () => {
  it.fails('is folded by default', async () => {
    const { useFiguresOpen } = await loadUseFiguresOpen()
    const { result } = renderHook(() => useFiguresOpen('team'))

    expect(result.current[0]).toBe(false)
  })

  it.fails('opens, and stays open for the next visit under `wk.figures.<key>`', async () => {
    const { useFiguresOpen } = await loadUseFiguresOpen()
    const first = renderHook(() => useFiguresOpen('team'))
    act(() => first.result.current[1](true))

    expect(first.result.current[0]).toBe(true)
    expect(localStorage.getItem('wk.figures.team')).not.toBeNull()

    first.unmount()
    const second = renderHook(() => useFiguresOpen('team'))

    expect(second.result.current[0]).toBe(true)
  })

  it.fails('folds again and stays folded for the next visit', async () => {
    const { useFiguresOpen } = await loadUseFiguresOpen()
    const first = renderHook(() => useFiguresOpen('team'))
    act(() => first.result.current[1](true))
    act(() => first.result.current[1](false))
    first.unmount()
    const second = renderHook(() => useFiguresOpen('team'))

    expect(second.result.current[0]).toBe(false)
  })

  it.fails('each list has its own preference', async () => {
    const { useFiguresOpen } = await loadUseFiguresOpen()
    const team = renderHook(() => useFiguresOpen('team'))
    act(() => team.result.current[1](true))
    const history = renderHook(() => useFiguresOpen('history'))

    expect(history.result.current[0]).toBe(false)
    expect(localStorage.getItem('wk.figures.history')).toBeNull()
  })

  it.fails('survives a storage that throws on read and on write: folded, and it still opens in memory', async () => {
    const { useFiguresOpen } = await loadUseFiguresOpen()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    const { result } = renderHook(() => useFiguresOpen('team'))

    expect(result.current[0]).toBe(false)

    act(() => result.current[1](true))

    expect(result.current[0]).toBe(true)
  })

  it.fails('survives a missing localStorage (privacy mode)', async () => {
    const { useFiguresOpen } = await loadUseFiguresOpen()
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('denied')
    })
    const { result } = renderHook(() => useFiguresOpen('team'))

    expect(result.current[0]).toBe(false)

    act(() => result.current[1](true))

    expect(result.current[0]).toBe(true)
  })
})
