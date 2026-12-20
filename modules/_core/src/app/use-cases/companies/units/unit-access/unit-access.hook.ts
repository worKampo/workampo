import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { unitAccessQueryKey } from '../../_api/unit-query-keys'
import { getUnitAccess } from '../../_api/units.api'

// `enabled` false waits: the drawer asks for the accesses only when its tab opens.
export function useUnitAccess({
  slug,
  id,
  enabled = true,
}: {
  slug: string
  id: string
  enabled?: boolean
}) {
  const client = useApiClient()

  return useQuery({
    queryKey: unitAccessQueryKey(slug, id),
    queryFn: () => getUnitAccess(client, { slug, id }),
    enabled,
  })
}
