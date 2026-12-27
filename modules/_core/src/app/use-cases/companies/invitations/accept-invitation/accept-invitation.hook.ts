import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { acceptInvitation } from '../../_api/invitations.api'
import { myCompaniesQueryPrefix } from '../../_api/query-keys'

export type AcceptedInvitation = Awaited<ReturnType<typeof acceptInvitation>>

export function useAcceptInvitation() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (token: string) => acceptInvitation(client, token),
    // Dropped, not marked as old: the guards take whatever is cached, and it lacks this company.
    onSuccess: () => queryClient.removeQueries({ queryKey: myCompaniesQueryPrefix }),
  })
}
