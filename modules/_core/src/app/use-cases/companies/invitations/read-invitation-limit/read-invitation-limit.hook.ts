import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { readInvitationLimit } from '../../_api/invitations.api'
import { invitationLimitQueryKey } from '../../_api/member-query-keys'

// How many people can still be invited. Asked for each time the form opens, since others of the company invite too; the
// API decides, so without it the form works the same.
export function useInvitationLimit(slug: string) {
  const client = useApiClient()

  return useQuery({
    queryKey: invitationLimitQueryKey(slug),
    queryFn: () => readInvitationLimit(client, { slug }),
    staleTime: 0,
  })
}
