import type { QueryClient } from '@tanstack/react-query'
import { allUsersListsQueryKey } from './_api/query-keys'

// Another domain wrote something the lists of Usuarios show: they are asked for again.
export function allUsersChanged(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: allUsersListsQueryKey })
}
