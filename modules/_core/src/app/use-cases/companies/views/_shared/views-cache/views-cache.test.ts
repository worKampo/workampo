import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { problem } from '../../../../_shared/testing/_shared/fake-api'
import { hookWrapper } from '../../../../_shared/testing/_shared/hook-wrapper'
import { viewsQueryKey } from '../../../_api/view-query-keys'
import { useCreateView } from '../../create-view/create-view.hook'
import { useDeleteView } from '../../delete-view/delete-view.hook'
import { useUpdateView } from '../../update-view/update-view.hook'

const AT = { slug: 'northwind', table: 'core.units' } as const
const KEY = viewsQueryKey(AT)
// Another domain's key, written by hand: companies does not import access' internals.
const ME = ['access', 'me']
const ANA = { id: 'u1', email: 'ana@example.com' }
const BEA = { id: 'u2', email: 'bea@example.com' }
const STATE = { q: 'norte', sort: '', pageSize: 50, hidden: [], f: {} } as const
const listOf = (name: string) => ({
  items: [{ id: name, name, state: STATE }],
  last: null,
  full: false,
})

const useChanges = () => ({
  create: useCreateView(AT),
  update: useUpdateView(AT),
  remove: useDeleteView(AT),
})
type Changes = ReturnType<typeof useChanges>
const save = ({ create }: Changes) =>
  create.mutateAsync({
    input: { name: 'De Ana', state: { ...STATE, hidden: [] } },
    idempotencyKey: 'k',
  })
const rename = ({ update }: Changes) =>
  update.mutateAsync({ id: 'De Ana', input: { name: 'Otra' } })
const remove = ({ remove: { mutateAsync } }: Changes) => mutateAsync('De Ana')

const failure = () => problem({ status: 500, code: 'api.internal' })

for (const [what, { change, refused, list }] of Object.entries({
  'a view saved': { change: save, refused: false, list: true },
  'a view saved, its list refused': { change: save, refused: false, list: false },
  'a view refused': { change: save, refused: true, list: true },
  'a name refused': { change: rename, refused: true, list: true },
  'a view deleted': { change: remove, refused: false, list: true },
}))
  it(`@id:companies-356-5 ${what} by one person never reaches the next one on the same tab`, async () => {
    const { wrapper, queryClient, sent } = hookWrapper(({ method }) => {
      if (method !== 'GET')
        return refused ? failure() : Response.json({ id: 'new', name: 'De Ana', state: STATE })
      // Ana leaves and Bea opens the same table while the list of Ana is on its way.
      queryClient.setQueryData(ME, BEA)
      queryClient.setQueryData(KEY, listOf('De Bea'))

      return list ? Response.json(listOf('De Ana')) : failure()
    })
    queryClient.setQueryData(ME, ANA)
    queryClient.setQueryData(KEY, listOf('De Ana'))
    const { result } = renderHook(useChanges, { wrapper })

    await act(async () => {
      await change(result.current).catch(() => undefined)
      // The list after a refused change is not waited for.
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(sent.map(({ method }) => method)).toContain('GET')
    expect(queryClient.getQueryData(KEY)).toEqual(listOf('De Bea'))
  })

it('@id:companies-356-1 the same person gets the list as the API has it after a change', async () => {
  const { wrapper, queryClient } = hookWrapper(({ method }) =>
    method === 'GET' ? Response.json(listOf('Al día')) : failure(),
  )
  queryClient.setQueryData(ME, ANA)
  queryClient.setQueryData(KEY, { ...listOf('De Ana'), last: 'mine' })
  const { result } = renderHook(useChanges, { wrapper })

  await act(() => save(result.current).catch(() => undefined))

  await waitFor(() =>
    expect(queryClient.getQueryData(KEY)).toEqual({ ...listOf('Al día'), last: 'mine' }),
  )
})
