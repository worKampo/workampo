import { useQuery } from '@tanstack/react-query'
import { fits } from '#domain/_shared/platform-setting/platform-setting'
import { useApiClient } from '../../../_shared/api-client-context'
import { readInvitationLimit } from '../../_api/invitations.api'
import { invitationLimitQueryKey } from '../../_api/member-query-keys'

const AGAIN_MS = 60_000

// How many people can still be invited. Asked for each time the form opens, since others of the company invite too; the
// API decides, so without it the form works the same. While less than a whole request is left, or nobody else fits, it is
// asked again: the form may be stopped by it, and it comes back with time, or when someone makes room.
export function useInvitationLimit(slug: string) {
  const client = useApiClient()

  return useQuery({
    queryKey: invitationLimitQueryKey(slug),
    queryFn: () => readInvitationLimit(client, { slug }),
    staleTime: 0,
    refetchInterval: ({ state: { data } }) =>
      data && (data.remaining < data.perRequest || !fits(data.people)) ? AGAIN_MS : false,
  })
}
