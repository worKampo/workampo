import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../../_shared/api-client-context'
import { ApiError } from '../../../../_shared/api-error/api-error'
import { readSetting } from '../../../_api/platform-settings.api'
import { settingRecordQueryKey } from '../../../_api/platform-settings-query-keys'

export type SettingRecord = Awaited<ReturnType<typeof readSetting>>
export type SettingEntry = SettingRecord['history'][number]

const KEPT_MS = 30_000

// A setting with the general figure and its history. What was read shows at once and is asked again. `isMissing`: there
// is no such exception, or not any more.
export function useSettingRecord(id: string) {
  const client = useApiClient()
  const record = useQuery({
    queryKey: settingRecordQueryKey(id),
    queryFn: () => readSetting(client, id),
    staleTime: 0,
    gcTime: KEPT_MS,
  })

  return {
    ...record,
    isMissing: record.error instanceof ApiError && record.error.status === 404,
  }
}
