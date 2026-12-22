import { renderHook, waitFor } from '@testing-library/react'
import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { hookWrapper } from '../../../_shared/testing/_shared/hook-wrapper'
import { useUnits } from '../list-units/list-units.hook'
import { useDeactivatePreview } from './deactivate-unit.deactivate-preview.hook'
import { useDeactivateUnit, useReactivateUnit } from './deactivate-unit.hook'

const list = { items: [], total: 0, counts: {}, kinds: [], scope: {} }

describe('deactivate hooks', () => {
  it('@id:companies-73-13 reads what deactivating turns off and who loses the access', async () => {
    const { wrapper, sent } = hookWrapper(() => Response.json({ units: 3, people: 1 }))

    const { result } = renderHook(() => useDeactivatePreview({ slug: 'northwind', id: 'u1' }), {
      wrapper,
    })

    await waitFor(() => expect(result.current.data).toEqual({ units: 3, people: 1 }))
    expect(sent[0]?.url).toBe('https://app.test/api/t/northwind/units/u1/deactivate-preview')
  })

  it('@id:companies-73-13 deactivating and reactivating refresh the list', async () => {
    const { wrapper, sent } = hookWrapper(({ method }) =>
      method === 'GET' ? Response.json(list) : Response.json({}),
    )
    const { result } = renderHook(
      () => ({
        units: useUnits('northwind'),
        off: useDeactivateUnit('northwind'),
        on: useReactivateUnit('northwind'),
      }),
      { wrapper },
    )
    await waitFor(() => expect(result.current.units.isSuccess).toBe(true))
    const gets = () => sent.filter((request) => request.method === 'GET').length

    await act(() => result.current.off.mutateAsync({ id: 'u1', previewMark: 'm1' }))
    await waitFor(() => expect(gets()).toBe(2))
    await act(() => result.current.on.mutateAsync({ id: 'u1' }))
    await waitFor(() => expect(gets()).toBe(3))
    expect(
      sent.filter((request) => request.method === 'POST').map((request) => request.url),
    ).toEqual([
      'https://app.test/api/t/northwind/units/u1/deactivate',
      'https://app.test/api/t/northwind/units/u1/reactivate',
    ])
  })
})
