import { settingsQueryOptions } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import type { RouterContext } from '../../../../web/_shared/router/_shared/router-context'
import { settingsQueryFromSearch } from './settings.search'

// The first load, before the page draws. A failure is left to the page, which says that only this list failed.
export const loadSettings = (
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  search: Record<string, unknown>,
): Promise<void> =>
  queryClient.prefetchQuery(settingsQueryOptions(apiClient, settingsQueryFromSearch(search)))
