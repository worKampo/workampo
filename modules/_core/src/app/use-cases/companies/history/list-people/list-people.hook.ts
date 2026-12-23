import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { listHistoryPeople } from '../../_api/history.api'
import { historyPeopleQueryKey } from '../../_api/history-query-keys'

// The names go soon after the page does: who may see them can change.
const FRESH_MS = 30_000

export function useHistoryPeople(slug: string) {
  const client = useApiClient()

  return useQuery({
    queryKey: historyPeopleQueryKey(slug),
    queryFn: () => listHistoryPeople(client, { slug }),
    staleTime: FRESH_MS,
    gcTime: FRESH_MS,
  })
}
