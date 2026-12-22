import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { hookWrapper } from '../../../_shared/testing/_shared/hook-wrapper'
import { ME_QUERY_KEY } from '../../_api/query-keys'
import { useVerifyCode } from './verify-code.hook'

// Another domain's key, written by hand: access does not import companies' internals.
const companyKey = ['companies', 'context', 'northwind']

const signInAs =
  (user: { id: string; email: string }) =>
  ({ method }: { method: string }) =>
    method === 'GET' ? Response.json(user) : Response.json({ user }, { status: 201 })

it('@id:access-96-2 a verified code leaves the signed-in user in the cache', async () => {
  const user = { id: 'u1', email: 'ana@example.com' }
  const { wrapper, queryClient } = hookWrapper(signInAs(user))
  const { result } = renderHook(() => useVerifyCode(), { wrapper })

  await act(() => result.current.mutateAsync({ email: 'ana@example.com', code: '424242' }))

  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual(user)
})

it('@id:access-96-2 a new sign-in drops the company data of the previous session', async () => {
  const user = { id: 'u2', email: 'bea@example.com' }
  const { wrapper, queryClient } = hookWrapper(signInAs(user))
  queryClient.setQueryData(companyKey, { name: 'Northwind Logistics' })
  const { result } = renderHook(() => useVerifyCode(), { wrapper })

  await act(() => result.current.mutateAsync({ email: 'bea@example.com', code: '424242' }))

  expect(queryClient.getQueryData(companyKey)).toBeUndefined()
  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual(user)
})

// POST /api/sessions answers only id and email: the saved language comes from /api/me.
it('@id:access-94-3 after a code sign-in me holds the language saved in the account', async () => {
  const me = { id: 'u1', email: 'ana@example.com', name: 'Ana', language: 'en' }
  const { wrapper, queryClient } = hookWrapper(({ method, url }) =>
    method === 'GET' && new URL(url).pathname === '/api/me'
      ? Response.json(me)
      : Response.json({ user: { id: me.id, email: me.email } }, { status: 201 }),
  )
  const { result } = renderHook(() => useVerifyCode(), { wrapper })

  await act(() => result.current.mutateAsync({ email: me.email, code: '424242' }))

  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual(me)
})

it('@id:access-96-2 a sign-in that verifies but cannot read me still replaces the session', async () => {
  const user = { id: 'u3', email: 'cai@example.com' }
  const { wrapper, queryClient } = hookWrapper(({ method }) =>
    method === 'GET'
      ? Response.json({ code: 'api.unexpected' }, { status: 500 })
      : Response.json({ user }, { status: 201 }),
  )
  queryClient.setQueryData(companyKey, { name: 'Northwind Logistics' })
  const { result } = renderHook(() => useVerifyCode(), { wrapper })

  await act(() => result.current.mutateAsync({ email: user.email, code: '424242' }))

  expect(queryClient.getQueryData(companyKey)).toBeUndefined()
  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual(user)
})
