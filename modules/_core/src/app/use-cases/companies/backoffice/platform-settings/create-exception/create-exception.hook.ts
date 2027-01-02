import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { createException } from '../../../_api/platform-settings.api'
import { settingsQueryKey } from '../../../_api/platform-settings-query-keys'

export type NewException = Parameters<typeof createException>[1]['input']

export function useCreateException() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (args: Parameters<typeof createException>[1]) => createException(client, args),
    // Refused too: somebody else may have created it meanwhile.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: settingsQueryKey })
    },
  })
}
