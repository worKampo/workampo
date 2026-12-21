import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { unitAccessQueryPrefix, unitsQueryKey } from '../../_api/unit-query-keys'
import { deactivateUnit, reactivateUnit } from '../../_api/units.api'

// Turning a unit off or on changes the list and who reaches each unit, so both are read again.
function useRefresh(slug: string) {
  const queryClient = useQueryClient()

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: unitsQueryKey(slug) }),
      queryClient.invalidateQueries({ queryKey: unitAccessQueryPrefix(slug) }),
    ])
}

export function useDeactivateUnit(slug: string) {
  const client = useApiClient()
  const refresh = useRefresh(slug)

  return useMutation({
    mutationFn: (variables: { id: string; previewMark: string }) =>
      deactivateUnit(client, { slug, ...variables }),
    onSuccess: refresh,
  })
}

// A 409 `companies.unit_inactive_parent` when the unit above is off: the caller says it.
export function useReactivateUnit(slug: string) {
  const client = useApiClient()
  const refresh = useRefresh(slug)

  return useMutation({
    mutationFn: (variables: { id: string }) => reactivateUnit(client, { slug, ...variables }),
    onSuccess: refresh,
  })
}
