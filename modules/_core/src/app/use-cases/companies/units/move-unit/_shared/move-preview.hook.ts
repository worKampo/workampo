import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { movePreviewQueryKey } from '../../../_api/unit-query-keys'
import { getMovePreview } from '../../../_api/units.api'

// Who loses and who gains access if the unit moves under `parentId`; waits until a destination is chosen.
export function useMovePreview({
  slug,
  id,
  parentId,
}: {
  slug: string
  id: string
  parentId: string | null
}) {
  const client = useApiClient()

  return useQuery({
    queryKey: movePreviewQueryKey({ slug, id, parentId: parentId ?? '' }),
    queryFn: () => getMovePreview(client, { slug, id, parentId: parentId ?? '' }),
    enabled: parentId !== null,
  })
}
