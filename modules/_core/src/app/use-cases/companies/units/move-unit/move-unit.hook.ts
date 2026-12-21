import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { unitAccessQueryPrefix, unitsQueryKey } from '../../_api/unit-query-keys'
import { moveUnit } from '../../_api/units.api'

type MoveUnitVariables = { id: string; parentId: string; previewMark: string }

export function useMoveUnit(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: MoveUnitVariables) => moveUnit(client, { slug, ...variables }),
    // A move changes the paths, and who reaches each unit through the ones above.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: unitsQueryKey(slug) }),
        queryClient.invalidateQueries({ queryKey: unitAccessQueryPrefix(slug) }),
      ]),
  })
}
