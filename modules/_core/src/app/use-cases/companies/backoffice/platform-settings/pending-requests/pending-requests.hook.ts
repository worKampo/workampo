import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { readPendingRequests } from '../../../_api/platform-settings.api'
import { pendingRequestsQueryKey } from '../../../_api/platform-settings-query-keys'

export type PendingRequests = Awaited<ReturnType<typeof readPendingRequests>>

const FRESH_MS = 5000
// The menu is always on screen, so a request that arrives meanwhile shows without going anywhere.
const AGAIN_MS = 60_000

// How many companies and people ask for a higher limit and wait for an answer, for everyone of the team alike.
export function usePendingRequests() {
  const client = useApiClient()

  return useQuery({
    queryKey: pendingRequestsQueryKey,
    queryFn: () => readPendingRequests(client),
    staleTime: FRESH_MS,
    refetchInterval: AGAIN_MS,
  })
}
