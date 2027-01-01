import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { createInvitations } from '../../_api/invitations.api'
import { invitationLimitQueryKey, membersQueryKeys } from '../../_api/member-query-keys'
import { firstStepsQueryKey } from '../../_api/query-keys'

type CreateInvitationsVariables = Omit<Parameters<typeof createInvitations>[1], 'slug'>

export function useCreateInvitations(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: CreateInvitationsVariables) =>
      createInvitations(client, { slug, ...variables }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: membersQueryKeys(slug) })
      void queryClient.invalidateQueries({ queryKey: invitationLimitQueryKey(slug) })
      void queryClient.invalidateQueries({ queryKey: firstStepsQueryKey(slug) })
    },
  })
}
