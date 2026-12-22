import { queryOptions, useQuery } from '@tanstack/react-query'
import { resolveListQuery } from '@workampo/protocol/list-query'
import { myCompaniesList } from '#domain/companies/selection/_shared/my-companies-list'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { listMyCompanies } from '../../_api/companies.api'
import { myCompaniesQueryKey } from '../../_api/query-keys'

// shortcut: one page of 100 companies, page the picker if someone has more
const QUERY = resolveListQuery(myCompaniesList, { pageSize: 100 })

// Also for the router's guard and the next tickets, which run outside React.
export function myCompaniesQueryOptions(client: ApiClient) {
  return queryOptions({
    queryKey: myCompaniesQueryKey(QUERY),
    queryFn: () => listMyCompanies(client, QUERY),
  })
}

// `enabled` false waits: the shell's switcher asks for the list only when it opens. `retry: false` fails at
// once, where the person has a «Reintentar» in front of them instead of a wait.
export function useMyCompanies({
  enabled = true,
  retry,
}: {
  enabled?: boolean
  retry?: false | undefined
} = {}) {
  return useQuery({
    ...myCompaniesQueryOptions(useApiClient()),
    enabled,
    ...(retry === false && { retry }),
  })
}
