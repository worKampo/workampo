import { isForbidden } from '#app/use-cases/companies/_shared/forbidden'
import { membersQueryOptions } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { unitsQueryOptions } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { viewsQueryOptions } from '#app/use-cases/companies/views/list-views/list-views.hook'
import type { RouterContext } from '../../../_shared/router/_shared/router-context'
import { listViewsOf, openingSearch } from '../_shared/saved-views/saved-views.hook'
import { teamQueryFromSearch } from './team.search'

// The first load, before the page draws. Whoever may not see the people of the company gets the 403 page; any other
// failure is left to the page, which says that only this view failed.
export async function loadTeam(
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  { slug, search }: { slug: string; search: Record<string, unknown> },
): Promise<void> {
  // First, since the list to load may be the one of a view of the person. If they fail, the page opens with the ones it
  // had, or without them.
  const views = viewsQueryOptions(apiClient, { slug, table: 'core.members' })
  const saved = await queryClient
    .fetchQuery(views)
    .catch(() => queryClient.getQueryData(views.queryKey))
  const query = teamQueryFromSearch({
    search: openingSearch(search, saved?.last),
    views: listViewsOf(saved),
  })
  try {
    // With the tree, so that each unit shows where it is from the start. It never fails the page nor holds it: one
    // try, and the page tries again once open.
    await Promise.all([
      queryClient.fetchQuery(membersQueryOptions(apiClient, { slug, query })),
      queryClient.prefetchQuery({ ...unitsQueryOptions(apiClient, slug), retry: false }),
    ])
  } catch (error) {
    if (isForbidden(error)) throw error
  }
}
