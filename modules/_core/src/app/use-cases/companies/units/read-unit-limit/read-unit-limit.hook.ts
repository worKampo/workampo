import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { unitLimitQueryKey } from '../../_api/unit-query-keys'
import { readUnitLimit } from '../../_api/units.api'

// The places the company has, of those it may have. Asked for each time the form opens, since others add too; the API
// decides, so without it the form works the same.
export function useUnitLimit(slug: string) {
  const client = useApiClient()

  return useQuery({
    queryKey: unitLimitQueryKey(slug),
    queryFn: () => readUnitLimit(client, { slug }),
    staleTime: 0,
  })
}
