import { isForbidden } from '#app/use-cases/companies/_shared/forbidden'
import { historyQueryOptions } from '#app/use-cases/companies/history/list-history/list-history.hook'
import { viewsQueryOptions } from '#app/use-cases/companies/views/list-views/list-views.hook'
import type { RouterContext } from '../../../_shared/router/_shared/router-context'
import { listViewsOf, openingSearch } from '../_shared/saved-views/saved-views.hook'
import { requestFromSearch } from './history.search'

// The first load, before the page draws; one preloaded a while ago is asked for again. Whoever may not see the history gets the 403 page; any other failure is left
// to the page, which says that only this view failed.
export async function loadHistory(
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  { slug, search }: { slug: string; search: Record<string, unknown> },
): Promise<void> {
  // First, since the list to load may be the one of a view of the person. If they fail, the page opens with the ones it
  // had, or without them.
  const views = viewsQueryOptions(apiClient, { slug, table: 'core.history' })
  const saved = await queryClient
    .fetchQuery(views)
    .catch(() => queryClient.getQueryData(views.queryKey))
  const asked = { search: openingSearch(search, saved?.last), views: listViewsOf(saved) }
  try {
    await queryClient.fetchInfiniteQuery(
      historyQueryOptions(apiClient, { slug, request: requestFromSearch(asked) }),
    )
  } catch (error) {
    if (isForbidden(error)) throw error
  }
}
