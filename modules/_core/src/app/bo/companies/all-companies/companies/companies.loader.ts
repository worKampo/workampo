import { allCompaniesQueryOptions } from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import type { RouterContext } from '../../../../web/_shared/router/_shared/router-context'
import { companiesQueryFromSearch } from './companies.search'

// The first load, before the page draws. A failure is left to the page, which says that only this list failed.
export const loadCompanies = (
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  search: Record<string, unknown>,
): Promise<void> =>
  queryClient.prefetchQuery(allCompaniesQueryOptions(apiClient, companiesQueryFromSearch(search)))
