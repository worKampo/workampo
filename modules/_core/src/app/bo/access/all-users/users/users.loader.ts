import { allUsersQueryOptions } from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import type { RouterContext } from '../../../../web/_shared/router/_shared/router-context'
import { usersQueryFromSearch } from './users.search'

// The first load, before the page draws. A failure is left to the page, which says that only this list failed.
export const loadUsers = (
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  search: Record<string, unknown>,
): Promise<void> =>
  queryClient.prefetchQuery(allUsersQueryOptions(apiClient, usersQueryFromSearch(search)))
