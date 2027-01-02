import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { type AskVariables, askForPerson } from '../../_api/limit-requests.api'
import { ownedLimitQueryKey } from '../../_api/query-keys'

// Asks for more companies to own, as a company asks for its own.
export function useAskForPerson() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: AskVariables) =>
      askForPerson(client, { key: 'core.max-owned', ...variables }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ownedLimitQueryKey }),
  })
}
