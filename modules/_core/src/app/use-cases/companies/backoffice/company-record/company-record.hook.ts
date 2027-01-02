import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { readCompanyRecord } from '../../_api/all-companies.api'
import { companyRecordQueryKey } from '../../_api/all-companies-query-keys'

export type CompanyRecord = Awaited<ReturnType<typeof readCompanyRecord>>

const KEPT_MS = 30_000

// The record of a company in the backoffice. What was read shows at once and is asked again. `isMissing`: there is no
// such company, or not any more.
export function useCompanyRecord(id: string) {
  const client = useApiClient()
  const record = useQuery({
    queryKey: companyRecordQueryKey(id),
    queryFn: () => readCompanyRecord(client, id),
    staleTime: 0,
    gcTime: KEPT_MS,
  })

  return {
    ...record,
    isMissing: record.error instanceof ApiError && record.error.status === 404,
  }
}
