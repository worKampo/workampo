import type { QueryClient } from '@tanstack/react-query'
import { allUsersListsQueryKey } from '../../../../access/_api/query-keys'
import { allCompaniesListsQueryKey } from '../../../_api/all-companies-query-keys'
import { settingsQueryKey } from '../../../_api/platform-settings-query-keys'

// A figure saved, or a request answered: the lists of Empresas and Usuarios say who still asks for more.
export function settingsWritten(queryClient: QueryClient) {
  for (const queryKey of [settingsQueryKey, allCompaniesListsQueryKey, allUsersListsQueryKey])
    void queryClient.invalidateQueries({ queryKey })
}
