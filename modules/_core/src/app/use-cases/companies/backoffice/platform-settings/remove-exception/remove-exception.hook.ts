import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { removeException } from '../../../_api/platform-settings.api'
import {
  settingOwnersQueryKey,
  settingsListsQueryKey,
} from '../../../_api/platform-settings-query-keys'

export function useRemoveException() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (args: Parameters<typeof removeException>[1]) => removeException(client, args),
    // Not its own record: if open, it is about to close.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: settingsListsQueryKey })
      void queryClient.invalidateQueries({ queryKey: settingOwnersQueryKey })
    },
  })
}
