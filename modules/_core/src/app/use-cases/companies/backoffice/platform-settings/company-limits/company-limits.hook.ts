import { skipToken, useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { readLimits } from '../../../_api/platform-settings.api'
import { ownerLimitsQueryKey } from '../../../_api/platform-settings-query-keys'

export type LimitUse = Awaited<ReturnType<typeof readLimits>>['items'][number]

const KEPT_MS = 30_000

// What a company uses of each of its limits, once it is known which one it is. What was read shows at once and is asked
// again.
export function useCompanyLimits(id: string | undefined) {
  const client = useApiClient()

  return useQuery({
    queryKey: ownerLimitsQueryKey({ kind: 'company', id: id ?? '' }),
    queryFn: id === undefined ? skipToken : () => readLimits(client, { kind: 'company', id }),
    select: ({ items }) => items,
    staleTime: 0,
    gcTime: KEPT_MS,
  })
}
