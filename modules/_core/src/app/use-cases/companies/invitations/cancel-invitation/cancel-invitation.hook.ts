import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { cancelInvitation } from '../../_api/invitations.api'
import { membersQueryKeys } from '../../_api/member-query-keys'

export function useCancelInvitation(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => cancelInvitation(client, { slug, id }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: membersQueryKeys(slug) })
    },
  })
}
