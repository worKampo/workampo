import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { renewInvitation } from '../../_api/invitations.api'
import { invitationQueryKey, membersQueryKeys } from '../../_api/member-query-keys'
import { renewMany } from './renew-invitation.many'

// A new link for each invitation, with its days again; the last one stops working. It never fails: it says which ones
// were refused and why. A refusal may mean that it is no longer there, so the list is asked again either way.
export function useRenewInvitations(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (ids: string[]) => renewMany(ids, (id) => renewInvitation(client, { slug, id })),
    onSuccess: ({ renewed }) => {
      // Only the record already read: a link nobody looks at is not kept.
      for (const invitation of renewed)
        queryClient.setQueryData<typeof invitation>(
          invitationQueryKey(slug, invitation.altKey),
          (read) => read && invitation,
        )
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: membersQueryKeys(slug) })
    },
  })
}
