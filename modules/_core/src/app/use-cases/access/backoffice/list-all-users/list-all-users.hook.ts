import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import type { ListQuery } from '@workampo/protocol/list-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { listAllUsers } from '../../_api/all-users.api'
import { allUsersQueryKey } from '../../_api/query-keys'

export type UsersPage = Awaited<ReturnType<typeof listAllUsers>>
export type UserRow = UsersPage['items'][number]

// What the route has just loaded is not asked for again as the page draws, nor kept for later.
const FRESH_MS = 5000

export const allUsersQueryOptions = (client: ApiClient, query: ListQuery) =>
  queryOptions({
    queryKey: allUsersQueryKey(query),
    queryFn: () => listAllUsers(client, query),
    staleTime: FRESH_MS,
    gcTime: FRESH_MS,
  })

// Another search, filter or page keeps the rows on screen until the new ones arrive.
export const useAllUsers = (query: ListQuery) =>
  useQuery({
    ...allUsersQueryOptions(useApiClient(), query),
    placeholderData: keepPreviousData,
  })
