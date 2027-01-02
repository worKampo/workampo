import { skipToken, useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { readLimits } from '../../../_api/platform-settings.api'
import { ownerLimitsQueryKey } from '../../../_api/platform-settings-query-keys'

const KEPT_MS = 30_000

// What a person uses of each of their own limits, once it is known who they are. What was read shows at once and is asked
// again.
export function usePersonLimits(id: string | undefined) {
  const client = useApiClient()

  return useQuery({
    queryKey: ownerLimitsQueryKey({ kind: 'person', id: id ?? '' }),
    queryFn: id === undefined ? skipToken : () => readLimits(client, { kind: 'person', id }),
    select: ({ items }) => items,
    staleTime: 0,
    gcTime: KEPT_MS,
  })
}
