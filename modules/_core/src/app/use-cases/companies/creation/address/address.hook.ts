import { queryOptions, useQuery } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { getCompanyAddress } from '../../_api/companies.api'
import { companyAddressQueryKey } from '../../_api/query-keys'

// What goes around a slug in a company address; it only changes with the environment. Also for the
// creation route's loader, which has it cached before the form renders, so the line never jumps in.
export function companyAddressQueryOptions(client: ApiClient) {
  return queryOptions({
    queryKey: companyAddressQueryKey,
    queryFn: () => getCompanyAddress(client),
    staleTime: Number.POSITIVE_INFINITY,
  })
}

export function useCompanyAddress() {
  return useQuery(companyAddressQueryOptions(useApiClient()))
}
