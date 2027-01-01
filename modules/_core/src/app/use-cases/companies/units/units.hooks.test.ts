import { renderHook, waitFor } from '@testing-library/react'
import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { hookWrapper } from '../../_shared/testing/_shared/hook-wrapper'
import { firstStepsQueryKey } from '../_api/query-keys'
import { useCreateUnit } from './create-unit/create-unit.hook'
import { useUnits } from './list-units/list-units.hook'
import { useMovePreview } from './move-unit/_shared/move-preview.hook'
import { useMoveUnit } from './move-unit/move-unit.hook'
import { useUnitAccess } from './unit-access/unit-access.hook'
import { useUpdateUnit } from './update-unit/update-unit.hook'

const list = { items: [], total: 0, counts: {}, kinds: [], scope: {} }

describe('units hooks', () => {
  it('@id:companies-73-1 reads the list of a company, each slug its own query', async () => {
    const { wrapper, sent } = hookWrapper(() => Response.json(list))

    const { result } = renderHook(() => useUnits('northwind'), { wrapper })

    await waitFor(() => expect(result.current.data).toEqual(list))
    expect(sent[0]?.url).toBe('https://app.test/api/t/northwind/units')
  })

  it('@id:companies-73-3 creating, renaming and moving refresh the list', async () => {
    const { wrapper, sent } = hookWrapper(({ method }) =>
      method === 'GET' ? Response.json(list) : Response.json({}, { status: 201 }),
    )
    const { result } = renderHook(
      () => ({
        units: useUnits('northwind'),
        create: useCreateUnit('northwind'),
        update: useUpdateUnit('northwind'),
        move: useMoveUnit('northwind'),
      }),
      { wrapper },
    )
    await waitFor(() => expect(result.current.units.isSuccess).toBe(true))
    const gets = () => sent.filter((request) => request.method === 'GET').length

    await act(() =>
      result.current.create.mutateAsync({
        input: { parentId: 'c1', name: 'A', kind: 'B' },
        idempotencyKey: crypto.randomUUID(),
      }),
    )
    await waitFor(() => expect(gets()).toBe(2))
    await act(() => result.current.update.mutateAsync({ id: 'u1', input: { name: 'C' } }))
    await waitFor(() => expect(gets()).toBe(3))
    await act(() =>
      result.current.move.mutateAsync({ id: 'u1', parentId: 'u2', previewMark: 'm1' }),
    )
    await waitFor(() => expect(gets()).toBe(4))
  })

  it('@id:companies-830-2 a place added asks again for the first steps, which the home keeps', async () => {
    const { wrapper, queryClient } = hookWrapper(() => Response.json({}, { status: 201 }))
    queryClient.setQueryData(firstStepsQueryKey('northwind'), { items: [] })
    const { result } = renderHook(() => useCreateUnit('northwind'), { wrapper })

    await act(() =>
      result.current.mutateAsync({
        input: { parentId: 'c1', name: 'A', kind: 'B' },
        idempotencyKey: crypto.randomUUID(),
      }),
    )

    expect(queryClient.getQueryState(firstStepsQueryKey('northwind'))?.isInvalidated).toBe(true)
  })

  it('@id:companies-73-22the accesses wait while disabled and read the unit when enabled', async () => {
    const { wrapper, sent } = hookWrapper(() => Response.json({ here: [], above: [] }))

    const off = renderHook(() => useUnitAccess({ slug: 'northwind', id: 'u1', enabled: false }), {
      wrapper,
    })
    expect(off.result.current.fetchStatus).toBe('idle')
    expect(sent).toHaveLength(0)

    const on = renderHook(() => useUnitAccess({ slug: 'northwind', id: 'u1' }), { wrapper })
    await waitFor(() => expect(on.result.current.isSuccess).toBe(true))
    expect(sent[0]?.url).toBe('https://app.test/api/t/northwind/units/u1/access')
  })

  it('@id:companies-73-9 the move preview waits for a destination', async () => {
    const { wrapper, sent } = hookWrapper(() => Response.json({ loses: [], gains: [] }))

    const none = renderHook(() => useMovePreview({ slug: 'northwind', id: 'u1', parentId: null }), {
      wrapper,
    })
    expect(none.result.current.fetchStatus).toBe('idle')

    const chosen = renderHook(
      () => useMovePreview({ slug: 'northwind', id: 'u1', parentId: 'u2' }),
      { wrapper },
    )
    await waitFor(() => expect(chosen.result.current.isSuccess).toBe(true))
    expect(sent).toHaveLength(1)
    expect(sent[0]?.url).toContain('/units/u1/move-preview?parentId=u2')
  })
})
