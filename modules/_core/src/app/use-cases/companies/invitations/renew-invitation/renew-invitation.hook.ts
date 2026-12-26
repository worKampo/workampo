import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { renewInvitation } from '../../_api/invitations.api'
import {
  invitationQueryKey,
  invitationQueryKeys,
  membersQueryKeys,
} from '../../_api/member-query-keys'
import { renewMany } from './renew-invitation.many'

// A new link for each invitation, with its days again; the last one stops working. It never fails: it says which ones
// were refused and why. A refusal may mean that it is no longer there, so the list is asked again either way.
export function useRenewInvitations(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (ids: string[]) => renewMany(ids, (id) => renewInvitation(client, { slug, id })),
    onSuccess: async ({ renewed, refused }) => {
      for (const invitation of renewed) {
        const queryKey = invitationQueryKey(slug, invitation.altKey)
        // A read on its way may bring the link that no longer works.
        await queryClient.cancelQueries({ queryKey })
        // Only the record already read: a link nobody looks at is not kept.
        const read = queryClient.setQueryData<typeof invitation>(
          queryKey,
          (last) => last && invitation,
        )
        // Its first read was the one cancelled: it begins again.
        if (!read) void queryClient.invalidateQueries({ queryKey })
      }
      // One whose answer was lost may be renewed all the same, so its record asks which link it has now.
      if (refused.some(({ why }) => why !== 'gone'))
        void queryClient.invalidateQueries({ queryKey: invitationQueryKeys(slug) })
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: membersQueryKeys(slug) })
    },
  })
}
