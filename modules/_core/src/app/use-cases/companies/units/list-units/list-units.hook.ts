import { queryOptions, useQuery } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { unitsQueryKey } from '../../_api/unit-query-keys'
import { listUnits } from '../../_api/units.api'

// The whole tree in one answer: the page filters and searches in the browser.
export function unitsQueryOptions(client: ApiClient, slug: string) {
  return queryOptions({
    queryKey: unitsQueryKey(slug),
    queryFn: () => listUnits(client, { slug }),
  })
}

export function useUnits(slug: string) {
  return useQuery(unitsQueryOptions(useApiClient(), slug))
}
