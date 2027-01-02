import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { readPersonHistory } from '../../../_api/platform-settings.api'
import { ownerHistoryQueryKey } from '../../../_api/platform-settings-query-keys'

const KEPT_MS = 30_000

// What the team did with a person's own limits.
export function usePersonHistory(id: string) {
  const client = useApiClient()

  return useQuery({
    queryKey: ownerHistoryQueryKey({ kind: 'person', id }),
    queryFn: () => readPersonHistory(client, id),
    select: ({ items }) => items,
    staleTime: 0,
    gcTime: KEPT_MS,
  })
}
