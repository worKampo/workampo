import { queryOptions } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { openLink } from '../../_api/invitations.api'
import { openLinkQueryKey } from '../../_api/query-keys'

export type OpenedLink = Awaited<ReturnType<typeof openLink>>

// Never kept: what a link says changes with who opens it, and from one moment to the next.
export function openLinkQueryOptions(client: ApiClient, token: string) {
  return queryOptions({
    queryKey: openLinkQueryKey(token),
    queryFn: () => openLink(client, token),
    staleTime: 0,
    gcTime: 0,
  })
}
