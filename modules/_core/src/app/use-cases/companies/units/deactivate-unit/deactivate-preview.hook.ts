import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { deactivatePreviewQueryKey } from '../../_api/unit-query-keys'
import { getDeactivatePreview } from '../../_api/units.api'

// What deactivating the unit turns off and who loses their only access. Never kept: the answer is read at the
// moment the dialog opens, because the tree and the accesses change while the screen is open.
export function useDeactivatePreview({ slug, id }: { slug: string; id: string }) {
  const client = useApiClient()

  return useQuery({
    queryKey: deactivatePreviewQueryKey({ slug, id }),
    queryFn: () => getDeactivatePreview(client, { slug, id }),
    gcTime: 0,
  })
}
