import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { cancelInvitation } from '../../_api/invitations.api'
import { invitationQueryKeys, membersQueryKeys } from '../../_api/member-query-keys'

export function useCancelInvitation(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => cancelInvitation(client, { slug, id }),
    // It may be cancelled all the same, its answer lost: the record asks again.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: invitationQueryKeys(slug) })
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: membersQueryKeys(slug) })
    },
  })
}
