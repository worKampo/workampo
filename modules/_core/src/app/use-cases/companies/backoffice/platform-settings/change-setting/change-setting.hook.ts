import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { changeSetting } from '../../../_api/platform-settings.api'
import { settingsQueryKey } from '../../../_api/platform-settings-query-keys'

export function useChangeSetting() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (args: Parameters<typeof changeSetting>[1]) => changeSetting(client, args),
    // Refused too: somebody else may have changed it meanwhile.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: settingsQueryKey })
    },
  })
}
