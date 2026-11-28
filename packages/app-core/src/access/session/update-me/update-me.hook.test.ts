import { QueryClient } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { fakeApi } from '../../../_shared/testing/fake-api'
import { hookWrapper } from '../../../_shared/testing/hook-wrapper'
import { ME_QUERY_KEY } from '../../_api/query-keys'

// The module does not exist yet: a static import would fail the whole file instead of each test.
const MODULE = './update-me.hook'
const load = () => import(/* @vite-ignore */ MODULE)

const ANA = { id: 'u1', email: 'ana@example.com', name: 'Ana', language: null }
// Another domain's key, written by hand: access does not import companies' internals.
const companyKey = ['companies', 'context', 'northwind']

const answerWithLanguage = ({ body }: { body: unknown }) =>
  Response.json({ ...ANA, ...(body as { language: string }) })

it.fails('@id:access-94-3 useUpdateMe sends the language to PATCH /api/me and caches the answer as me', async () => {
  const { useUpdateMe } = await load()
  const { wrapper, queryClient, sent } = hookWrapper(answerWithLanguage)
  queryClient.setQueryData(ME_QUERY_KEY, ANA)
  queryClient.setQueryData(companyKey, { name: 'Northwind Logistics' })
  const { result } = renderHook(() => useUpdateMe(), { wrapper })

  await act(() => result.current.mutateAsync({ language: 'en' }))

  expect(
    sent.map(({ method, url, body }) => ({ method, path: new URL(url).pathname, body })),
  ).toEqual([{ method: 'PATCH', path: '/api/me', body: { language: 'en' } }])
  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual({ ...ANA, language: 'en' })
  // Same session: what it cached stays.
  expect(queryClient.getQueryData(companyKey)).toEqual({ name: 'Northwind Logistics' })
})

it.fails('@id:access-94-2 saveMyLanguage, for the router guards, saves and caches the same way', async () => {
  const { saveMyLanguage } = await load()
  const { client, sent } = fakeApi(answerWithLanguage)
  const queryClient = new QueryClient()

  await saveMyLanguage({ client, queryClient }, 'es')

  expect(sent.map(({ method, body }) => ({ method, body }))).toEqual([
    { method: 'PATCH', body: { language: 'es' } },
  ])
  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual({ ...ANA, language: 'es' })
})
