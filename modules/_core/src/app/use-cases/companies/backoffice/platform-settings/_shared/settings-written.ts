import type { QueryClient } from '@tanstack/react-query'
import { allUsersChanged } from '../../../../access/all-users-changed'
import { allCompaniesListsQueryKey } from '../../../_api/all-companies-query-keys'
import { settingsQueryKey } from '../../../_api/platform-settings-query-keys'

// A figure saved, or a request answered: the lists of Empresas and Usuarios say who still asks for more.
export function settingsWritten(queryClient: QueryClient) {
  for (const queryKey of [settingsQueryKey, allCompaniesListsQueryKey])
    void queryClient.invalidateQueries({ queryKey })
  allUsersChanged(queryClient)
}
