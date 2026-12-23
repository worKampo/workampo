import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { listHistoryPeople } from '../../_api/history.api'
import { historyPeopleQueryKey } from '../../_api/history-query-keys'
import { isForbidden } from '../list-history/list-history.hook'

export type HistoryPerson = Awaited<ReturnType<typeof listHistoryPeople>>['items'][number]

// The names go soon after the page does: who may see them can change.
const FRESH_MS = 30_000

export function useHistoryPeople(slug: string) {
  const client = useApiClient()

  return useQuery({
    queryKey: historyPeopleQueryKey(slug),
    queryFn: () => listHistoryPeople(client, { slug }),
    staleTime: FRESH_MS,
    gcTime: FRESH_MS,
    // Without access any more: the page's error, as when its list says so.
    throwOnError: isForbidden,
  })
}
