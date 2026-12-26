import { queryOptions, useQuery } from '@tanstack/react-query'
import type { ListQuery } from '@workampo/protocol/list-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { membersQueryKey } from '../../_api/member-query-keys'
import { listMembers } from '../../_api/members.api'
import { isForbidden } from '../../_shared/forbidden'

export type MembersPage = Awaited<ReturnType<typeof listMembers>>
export type MemberRow = MembersPage['items'][number]

// What the route has just loaded is not asked for again as the page draws. Nor is it kept for later: who may see whom
// can change, and it is shown only with the API's leave.
const FRESH_MS = 5000

type Asked = { slug: string; query: ListQuery }

export function membersQueryOptions(client: ApiClient, { slug, query }: Asked) {
  return queryOptions({
    queryKey: membersQueryKey(slug, query),
    queryFn: () => listMembers(client, { slug, query }),
    staleTime: FRESH_MS,
    gcTime: FRESH_MS,
  })
}

// Coming back to the tab asks again, since an access may have changed meanwhile.
export function useMembers({ slug, query }: Asked) {
  return useQuery({
    ...membersQueryOptions(useApiClient(), { slug, query }),
    // Another search, filter or page of the same company keeps its rows on screen until the new ones arrive.
    placeholderData: (rows, last) => (last?.queryKey[2] === slug ? rows : undefined),
    // Without access any more: the page's error, as when it opens.
    throwOnError: isForbidden,
  })
}
