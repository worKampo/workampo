import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { getCompanyAddress } from '../../_api/companies.api'
import { companyAddressQueryKey } from '../../_api/query-keys'

// What goes around a slug in a company address; it only changes with the environment.
export function useCompanyAddress() {
  const client = useApiClient()

  return useQuery({
    queryKey: companyAddressQueryKey,
    queryFn: () => getCompanyAddress(client),
    staleTime: Number.POSITIVE_INFINITY,
  })
}
