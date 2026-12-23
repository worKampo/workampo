import {
  historyQueryOptions,
  isForbidden,
} from '#app/use-cases/companies/history/list-history/list-history.hook'
import type { RouterContext } from '../../../_shared/router/_shared/root-route'
import { requestFromSearch } from './history.search'

// The first load, before the page draws; one preloaded a while ago is asked for again. Whoever may not see the history gets the 403 page; any other failure is left
// to the page, which says that only this view failed.
export async function loadHistory(
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  { slug, search }: { slug: string; search: Record<string, unknown> },
): Promise<void> {
  try {
    await queryClient.fetchInfiniteQuery(
      historyQueryOptions(apiClient, { slug, request: requestFromSearch(search) }),
    )
  } catch (error) {
    if (isForbidden(error)) throw error
  }
}
