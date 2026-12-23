import { renderHook, waitFor } from '@testing-library/react'
import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { hookWrapper } from '../../../_shared/testing/_shared/hook-wrapper'
import { useHistory } from './list-history.hook'

const REQUEST = { sort: '-createdAt', pageSize: 50 }

describe('useHistory', () => {
  it('@id:companies-462-1 goes on from the cursor of the last load until there is none', async () => {
    const { wrapper, sent } = hookWrapper(({ url }) =>
      Response.json(
        new URL(url).searchParams.has('cursor')
          ? { items: [{ id: 'b' }], nextCursor: null }
          : { items: [{ id: 'a' }], nextCursor: 'next' },
      ),
    )
    const { result } = renderHook(() => useHistory({ slug: 'northwind', request: REQUEST }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.hasNextPage).toBe(true))

    await act(() => result.current.fetchNextPage())

    await waitFor(() => expect(result.current.hasNextPage).toBe(false))
    expect(result.current.data?.pages.flatMap(({ items }) => items.map(({ id }) => id))).toEqual([
      'a',
      'b',
    ])
    expect(sent.map(({ url }) => new URL(url).search)).toEqual([
      '?sort=-createdAt&pageSize=50',
      '?sort=-createdAt&pageSize=50&cursor=next',
    ])
  })

  it('sends the start of the period only when there is one', async () => {
    const { wrapper, sent } = hookWrapper(() => Response.json({ items: [], nextCursor: null }))
    const from = '2026-09-24T00:00:00.000Z'
    const { result } = renderHook(
      () => useHistory({ slug: 'northwind', request: { ...REQUEST, from } }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(new URL(sent[0]?.url ?? '').searchParams.get('f.from')).toBe(from)
  })
})
