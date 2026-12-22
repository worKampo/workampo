import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { hookWrapper } from '../../../_shared/testing/_shared/hook-wrapper'
import { ME_QUERY_KEY } from '../../_api/query-keys'
import { useSignOut } from './sign-out.hook'

// Another domain's key, written by hand: access does not import companies' internals.
const companyKey = ['companies', 'context', 'northwind']

it('@id:access-96-14 signing out leaves no user in the cache', async () => {
  const { wrapper, queryClient } = hookWrapper(() => new Response(null, { status: 204 }))
  queryClient.setQueryData(ME_QUERY_KEY, { id: 'u1', email: 'ana@example.com' })
  const { result } = renderHook(() => useSignOut(), { wrapper })

  await act(() => result.current.mutateAsync())

  expect(queryClient.getQueryData(ME_QUERY_KEY)).toBeNull()
})

it('@id:access-96-14 signing out drops the company data the previous person loaded', async () => {
  const { wrapper, queryClient } = hookWrapper(() => new Response(null, { status: 204 }))
  queryClient.setQueryData(companyKey, { name: 'Northwind Logistics' })
  const { result } = renderHook(() => useSignOut(), { wrapper })

  await act(() => result.current.mutateAsync())

  expect(queryClient.getQueryData(companyKey)).toBeUndefined()
})

it('a callback of the hook runs after signing out even when the caller has unmounted, and not when it fails', async () => {
  const onSignedOut = vi.fn()
  const ok = hookWrapper(() => new Response(null, { status: 204 }))
  const first = renderHook(() => useSignOut({ onSignedOut }), { wrapper: ok.wrapper })
  act(() => first.result.current.mutate())
  first.unmount()
  await waitFor(() => expect(onSignedOut).toHaveBeenCalledTimes(1))

  const down = hookWrapper(() => new Response('down', { status: 503 }))
  const second = renderHook(() => useSignOut({ onSignedOut }), { wrapper: down.wrapper })
  await act(() => second.result.current.mutateAsync().catch(() => undefined))
  expect(onSignedOut).toHaveBeenCalledTimes(1)
})
