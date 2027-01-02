import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { declineRequest } from '../../../_api/platform-settings.api'
import { settingsQueryKey } from '../../../_api/platform-settings-query-keys'

// Leaves a limit as it is for who asked for more, with the reason they read.
export function useDeclineRequest() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (args: Parameters<typeof declineRequest>[1]) => declineRequest(client, args),
    // Refused too: somebody else may have answered it meanwhile.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: settingsQueryKey })
    },
  })
}
