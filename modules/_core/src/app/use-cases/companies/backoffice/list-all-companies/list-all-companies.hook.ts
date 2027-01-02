import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import type { ListQuery } from '@workampo/protocol/list-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { listAllCompanies } from '../../_api/all-companies.api'
import { allCompaniesQueryKey } from '../../_api/all-companies-query-keys'

export type CompaniesPage = Awaited<ReturnType<typeof listAllCompanies>>
export type CompanyRow = CompaniesPage['items'][number]

// What the route has just loaded is not asked for again as the page draws, nor kept for later.
const FRESH_MS = 5000

export const allCompaniesQueryOptions = (client: ApiClient, query: ListQuery) =>
  queryOptions({
    queryKey: allCompaniesQueryKey(query),
    queryFn: () => listAllCompanies(client, query),
    staleTime: FRESH_MS,
    gcTime: FRESH_MS,
  })

// Another search, filter or page keeps the rows on screen until the new ones arrive.
export const useAllCompanies = (query: ListQuery) =>
  useQuery({
    ...allCompaniesQueryOptions(useApiClient(), query),
    placeholderData: keepPreviousData,
  })
