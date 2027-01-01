import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { firstStepsQueryKey } from '../../_api/query-keys'
import { unitsQueryKey } from '../../_api/unit-query-keys'
import { createUnit } from '../../_api/units.api'

type CreateUnitVariables = {
  input: Parameters<typeof createUnit>[1]['input']
  idempotencyKey: string
}

export function useCreateUnit(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: CreateUnitVariables) => createUnit(client, { slug, ...variables }),
    onSuccess: () => {
      // The first place added does a step of the company.
      void queryClient.invalidateQueries({ queryKey: firstStepsQueryKey(slug) })

      return queryClient.invalidateQueries({ queryKey: unitsQueryKey(slug) })
    },
  })
}
