import {
  hashKey,
  infiniteQueryOptions,
  keepPreviousData,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect } from 'react'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { type HistoryRequest, listHistory } from '../../_api/history.api'
import { historyQueryKey, historyQueryKeys } from '../../_api/history-query-keys'

// How long an answer of the API holds without asking again.
const FRESH_MS = 5000

type Asked = { slug: string; request: HistoryRequest }

// By cursor: each load goes on from the last entry of the one before, so a change made meanwhile repeats none.
export function historyQueryOptions(client: ApiClient, { slug, request }: Asked) {
  return infiniteQueryOptions({
    queryKey: historyQueryKey(slug, request),
    queryFn: ({ pageParam }) => listHistory(client, { slug, request, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
    // What the route has just loaded is not asked for again as the page draws.
    staleTime: FRESH_MS,
    // Nor kept for later: who may see the history can change, and it is shown only with the API's leave.
    gcTime: FRESH_MS,
    // Coming back to the tab would ask again for every load on screen.
    refetchOnWindowFocus: false,
  })
}

export const isForbidden = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 403

export function useHistory(asked: Asked) {
  const { slug, request } = asked
  const queryClient = useQueryClient()
  const history = useInfiniteQuery({
    ...historyQueryOptions(useApiClient(), asked),
    // Another order, size or period keeps the rows on screen until its own arrive.
    placeholderData: keepPreviousData,
    // Without access any more: the page's error, as when it opens.
    throwOnError: isForbidden,
  })

  // Another order starts from the top: the list before, no longer in use here, goes with every load it had. On leaving,
  // so does this one, but not if it has just arrived: the page may be drawn twice as it opens.
  const shown = hashKey(historyQueryKey(slug, request))
  useEffect(() => {
    queryClient.removeQueries({
      queryKey: historyQueryKeys(slug),
      type: 'inactive',
      predicate: ({ queryHash }) => queryHash !== shown,
    })
  }, [queryClient, slug, shown])
  useEffect(
    () => () =>
      queryClient.removeQueries({
        queryKey: historyQueryKeys(slug),
        type: 'inactive',
        predicate: (query) => query.isStaleByTime(FRESH_MS),
      }),
    [queryClient, slug],
  )

  return history
}
