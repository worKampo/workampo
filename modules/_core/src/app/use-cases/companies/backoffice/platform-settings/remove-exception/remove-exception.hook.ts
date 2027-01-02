import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { removeException } from '../../../_api/platform-settings.api'
import { settingsListsQueryKey } from '../../../_api/platform-settings-query-keys'

export function useRemoveException() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (args: Parameters<typeof removeException>[1]) => removeException(client, args),
    // Only the lists: its record, if open, is about to close.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: settingsListsQueryKey })
    },
  })
}
