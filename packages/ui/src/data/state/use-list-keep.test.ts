import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { loadUseListKeep } from '../test-support/planned.test-support'

// Ticket #395, «La fila que se queda tras crear o editar»: the kept rows live in memory and empty with the next
// change of the query. `state/use-list-keep.ts` does not exist yet, so each test is `it.fails` until T3 builds it.
describe('useListKeep', () => {
  it.fails('starts with nothing kept and nothing removing', async () => {
    const { useListKeep } = await loadUseListKeep()
    const { result } = renderHook(() => useListKeep('a'))

    expect(result.current.kept).toEqual({ fresh: [], changed: [] })
    expect(result.current.removing).toEqual([])
  })

  it.fails('keeps the rows created and the rows changed, each once', async () => {
    const { useListKeep } = await loadUseListKeep()
    const { result } = renderHook(() => useListKeep('a'))

    act(() => result.current.keep({ fresh: ['n1'] }))
    act(() => result.current.keep({ changed: ['m2'] }))
    act(() => result.current.keep({ fresh: ['n1', 'n2'], changed: ['m2'] }))

    expect(result.current.kept).toEqual({ fresh: ['n1', 'n2'], changed: ['m2'] })
  })

  it.fails('keeps its rows while the query key is the same', async () => {
    const { useListKeep } = await loadUseListKeep()
    const { result, rerender } = renderHook(({ key }) => useListKeep(key), {
      initialProps: { key: 'a' },
    })

    act(() => result.current.keep({ changed: ['m2'] }))
    rerender({ key: 'a' })

    expect(result.current.kept.changed).toEqual(['m2'])
  })

  it.fails('empties the kept rows when the query key changes, and keeps again after that', async () => {
    const { useListKeep } = await loadUseListKeep()
    const { result, rerender } = renderHook(({ key }) => useListKeep(key), {
      initialProps: { key: 'a' },
    })

    act(() => result.current.keep({ fresh: ['n1'], changed: ['m2'] }))
    rerender({ key: 'b' })

    expect(result.current.kept).toEqual({ fresh: [], changed: [] })

    act(() => result.current.keep({ changed: ['m3'] }))

    expect(result.current.kept).toEqual({ fresh: [], changed: ['m3'] })
  })

  it.fails('removing a row takes it out of the kept rows and tracks it while it folds out', async () => {
    const { useListKeep } = await loadUseListKeep()
    const { result } = renderHook(() => useListKeep('a'))

    act(() => result.current.keep({ fresh: ['n1'], changed: ['m2'] }))
    act(() => result.current.remove(['m2', 'm9']))

    expect(result.current.removing).toEqual(['m2', 'm9'])
    expect(result.current.kept).toEqual({ fresh: ['n1'], changed: [] })
  })

  it.fails('removing nothing changes nothing', async () => {
    const { useListKeep } = await loadUseListKeep()
    const { result } = renderHook(() => useListKeep('a'))

    act(() => result.current.keep({ changed: ['m2'] }))
    act(() => result.current.remove([]))

    expect(result.current.removing).toEqual([])
    expect(result.current.kept.changed).toEqual(['m2'])
  })

  it.fails('keep with no rows changes nothing', async () => {
    const { useListKeep } = await loadUseListKeep()
    const { result } = renderHook(() => useListKeep('a'))

    act(() => result.current.keep({}))

    expect(result.current.kept).toEqual({ fresh: [], changed: [] })
  })
})
