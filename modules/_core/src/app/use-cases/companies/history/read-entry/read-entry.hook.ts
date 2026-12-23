import { queryOptions, useQuery } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { readHistoryEntry } from '../../_api/history.api'
import { historyEntryQueryKey } from '../../_api/history-query-keys'

// An entry never changes, but who may read it can: it is not kept once closed for long.
const FRESH_MS = 5000

export function historyEntryQueryOptions(
  client: ApiClient,
  { slug, id }: { slug: string; id: string },
) {
  return queryOptions({
    queryKey: historyEntryQueryKey(slug, id),
    queryFn: () => readHistoryEntry(client, { slug, id }),
    staleTime: FRESH_MS,
    gcTime: FRESH_MS,
    refetchOnWindowFocus: false,
  })
}

const isStatus = (error: unknown, status: number) =>
  error instanceof ApiError && error.status === status

// One that does not exist and another company's are the same answer.
export const isNoEntry = (error: unknown): boolean => isStatus(error, 404)

export function useHistoryEntry(asked: { slug: string; id: string }) {
  return useQuery({
    ...historyEntryQueryOptions(useApiClient(), asked),
    // Without access any more: the page's error, as its list's.
    throwOnError: (error) => isStatus(error, 403),
  })
}
