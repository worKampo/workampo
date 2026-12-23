import { infiniteQueryOptions, keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { type HistoryRequest, listHistory } from '../../_api/history.api'
import { historyQueryKey } from '../../_api/history-query-keys'

type Asked = { slug: string; request: HistoryRequest }

// By cursor: each load goes on from the last entry of the one before, so a change made meanwhile repeats none.
export function historyQueryOptions(client: ApiClient, { slug, request }: Asked) {
  return infiniteQueryOptions({
    queryKey: historyQueryKey(slug, request),
    queryFn: ({ pageParam }) => listHistory(client, { slug, request, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
    // What the route has just loaded is not asked for again as the page draws.
    staleTime: 5000,
    // Coming back to the tab would ask again for every load on screen.
    refetchOnWindowFocus: false,
  })
}

export const isForbidden = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 403

export function useHistory(asked: Asked) {
  return useInfiniteQuery({
    ...historyQueryOptions(useApiClient(), asked),
    // Another order, size or period keeps the rows on screen until its own arrive.
    placeholderData: keepPreviousData,
    // Without access any more: the page's error, as when it opens.
    throwOnError: isForbidden,
  })
}
