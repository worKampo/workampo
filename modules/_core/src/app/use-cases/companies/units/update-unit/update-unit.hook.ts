import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { unitsQueryKey } from '../../_api/unit-query-keys'
import { updateUnit } from '../../_api/units.api'

type UpdateUnitVariables = { id: string; input: { name?: string; kind?: string } }

// Rename or change the kind, one field at a time from the field that saves itself, or both.
export function useUpdateUnit(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: UpdateUnitVariables) => updateUnit(client, { slug, ...variables }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: unitsQueryKey(slug) }),
  })
}
