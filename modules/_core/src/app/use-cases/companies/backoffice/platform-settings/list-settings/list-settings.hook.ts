import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import type { ListQuery } from '@workampo/protocol/list-query'
import type { ApiClient } from '../../../../_shared/api-client'
import { useApiClient } from '../../../../_shared/api-client-context'
import { listSettings } from '../../../_api/platform-settings.api'
import { settingsListQueryKey } from '../../../_api/platform-settings-query-keys'

export type SettingsPage = Awaited<ReturnType<typeof listSettings>>
export type SettingRow = SettingsPage['items'][number]

// What the route has just loaded is not asked for again as the page draws, nor kept for later.
const FRESH_MS = 5000

export const settingsQueryOptions = (client: ApiClient, query: ListQuery) =>
  queryOptions({
    queryKey: settingsListQueryKey(query),
    queryFn: () => listSettings(client, query),
    staleTime: FRESH_MS,
    gcTime: FRESH_MS,
  })

// Another search, filter or page keeps the rows on screen until the new ones arrive.
export const useSettings = (query: ListQuery) =>
  useQuery({
    ...settingsQueryOptions(useApiClient(), query),
    placeholderData: keepPreviousData,
  })
