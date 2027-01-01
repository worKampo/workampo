import { onlineManager, QueryClient } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { fakeApi } from '../../../_shared/testing/_shared/fake-api'
import { hookWrapper } from '../../../_shared/testing/_shared/hook-wrapper'
import { ME_QUERY_KEY } from '../../_api/query-keys'
import { saveMyLanguage, useUpdateMe } from './update-me.hook'

afterEach(() => onlineManager.setOnline(true))

const ANA = { id: 'u1', email: 'ana@example.com', name: 'Ana', language: null }
// Another domain's key, written by hand: access does not import companies' internals.
const companyKey = ['companies', 'context', 'northwind']

const answerWithLanguage = ({ body }: { body: unknown }) =>
  Response.json({ ...ANA, ...(body as { language: string }) })

it('@id:access-94-3 useUpdateMe sends the language to PATCH /api/me and caches the answer as me', async () => {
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

it('@id:access-94-2 saveMyLanguage, for the router guards, saves and caches the same way', async () => {
  const { client, sent } = fakeApi(answerWithLanguage)
  const queryClient = new QueryClient()
  // The guards save after reading me, so it is always cached.
  queryClient.setQueryData(ME_QUERY_KEY, ANA)

  await saveMyLanguage({ client, queryClient }, 'es')

  expect(sent.map(({ method, body }) => ({ method, body }))).toEqual([
    { method: 'PATCH', body: { language: 'es' } },
  ])
  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual({ ...ANA, language: 'es' })
})

it('@id:access-94-3 a late answer after the session changed does not bring the previous account back', async () => {
  const BEA = { id: 'u2', email: 'bea@example.com', name: 'Bea', language: null }
  const { wrapper, queryClient } = hookWrapper((sent) => {
    // Another sign-in lands while the save is on its way.
    queryClient.setQueryData(ME_QUERY_KEY, BEA)
    return answerWithLanguage(sent)
  })
  queryClient.setQueryData(ME_QUERY_KEY, ANA)
  const { result } = renderHook(() => useUpdateMe(), { wrapper })

  await act(() => result.current.mutateAsync({ language: 'en' }))

  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual(BEA)
})

it('@id:access-770-3 a language whose answer arrives after a new name does not bring the old name back', async () => {
  let answerLanguage: () => void = () => {}
  const { wrapper, queryClient } = hookWrapper(({ body }) => {
    const answer = Response.json({ ...ANA, ...(body as object) })
    if (!(body as { language?: string }).language) return answer

    return new Promise<Response>((resolve) => {
      answerLanguage = () => resolve(answer)
    })
  })
  queryClient.setQueryData(ME_QUERY_KEY, ANA)
  const { result: language } = renderHook(() => useUpdateMe(), { wrapper })
  const { result: name } = renderHook(() => useUpdateMe(), { wrapper })

  await act(async () => {
    const saving = language.current.mutateAsync({ language: 'en' })
    await name.current.mutateAsync({ name: 'Ana Ruiz' })
    answerLanguage()
    await saving
  })

  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual({
    ...ANA,
    name: 'Ana Ruiz',
    language: 'en',
  })
})

it('@id:access-94-2 saveMyLanguage does not bring the previous account back after the session changed', async () => {
  const BEA = { id: 'u2', email: 'bea@example.com', name: 'Bea', language: null }
  const queryClient = new QueryClient()
  queryClient.setQueryData(ME_QUERY_KEY, ANA)
  const { client } = fakeApi((sent) => {
    queryClient.setQueryData(ME_QUERY_KEY, BEA)
    return answerWithLanguage(sent)
  })

  await saveMyLanguage({ client, queryClient }, 'es')

  expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual(BEA)
})

it('useUpdateMe offline runs the request and fails at once instead of waiting for the network', async () => {
  onlineManager.setOnline(false)
  const { wrapper } = hookWrapper(() => {
    throw new TypeError('Failed to fetch')
  })
  const { result } = renderHook(() => useUpdateMe(), { wrapper })

  const outcome = await Promise.race([
    result.current.mutateAsync({ language: 'en' }).then(
      () => 'saved',
      () => 'failed',
    ),
    new Promise((resolve) => setTimeout(() => resolve('hung'), 500)),
  ])

  expect(outcome).toBe('failed')
})
