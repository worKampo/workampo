import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { readCompanyHistory } from '../../_api/platform-settings.api'
import { ownerHistoryQueryKey } from '../../_api/platform-settings-query-keys'

export type CompanyEntry = Awaited<ReturnType<typeof readCompanyHistory>>['items'][number]

const KEPT_MS = 30_000

// The last things done in a company, by its people and by support.
export function useCompanyHistory(id: string) {
  const client = useApiClient()

  return useQuery({
    queryKey: ownerHistoryQueryKey({ kind: 'company', id }),
    queryFn: () => readCompanyHistory(client, id),
    select: ({ items }) => items,
    staleTime: 0,
    gcTime: KEPT_MS,
  })
}
