import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { readOwnedLimit } from '../../_api/companies.api'
import { ownedLimitQueryKey } from '../../_api/query-keys'

// The companies I own, of those I may own. Asked for each time the form opens; the API decides, so without it the form
// works the same.
export function useOwnedLimit() {
  const client = useApiClient()

  return useQuery({
    queryKey: ownedLimitQueryKey,
    queryFn: () => readOwnedLimit(client),
    staleTime: 0,
  })
}
