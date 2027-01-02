import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { readUserRecord } from '../../_api/all-users.api'
import { userRecordQueryKey } from '../../_api/query-keys'

export type UserRecord = Awaited<ReturnType<typeof readUserRecord>>

const KEPT_MS = 30_000

// The record of an account in the backoffice. What was read shows at once and is asked again. `isMissing`: there is no
// such account, or not any more.
export function useUserRecord(id: string) {
  const client = useApiClient()
  const record = useQuery({
    queryKey: userRecordQueryKey(id),
    queryFn: () => readUserRecord(client, id),
    staleTime: 0,
    gcTime: KEPT_MS,
  })

  return {
    ...record,
    isMissing: record.error instanceof ApiError && record.error.status === 404,
  }
}
