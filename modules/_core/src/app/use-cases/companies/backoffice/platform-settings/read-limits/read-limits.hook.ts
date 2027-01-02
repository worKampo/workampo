import { skipToken, useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { readLimits } from '../../../_api/platform-settings.api'
import { ownerLimitsQueryKey, type SettingOwner } from '../../../_api/platform-settings-query-keys'

export type LimitUse = Awaited<ReturnType<typeof readLimits>>['items'][number]

const KEPT_MS = 30_000

// What a company or a person uses of each of their limits, once it is known who they are. What was read shows at once
// and is asked again.
export function useLimits({ kind, id }: { kind: SettingOwner['kind']; id: string | undefined }) {
  const client = useApiClient()

  return useQuery({
    queryKey: ownerLimitsQueryKey({ kind, id: id ?? '' }),
    queryFn: id === undefined ? skipToken : () => readLimits(client, { kind, id }),
    select: ({ items }) => items,
    staleTime: 0,
    gcTime: KEPT_MS,
  })
}
