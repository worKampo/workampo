import { unitsQueryOptions } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { viewsQueryOptions } from '#app/use-cases/companies/views/list-views/list-views.hook'
import type { RouterContext } from '../../../../_shared/router/_shared/router-context'

// The tree and the person's views of it, before the page draws. A failure is left to the page: without the tree it
// says so, and without the views it opens all the same.
export async function loadStructure(
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  slug: string,
): Promise<void> {
  await Promise.all([
    queryClient.prefetchQuery(unitsQueryOptions(apiClient, slug)),
    queryClient.prefetchQuery(viewsQueryOptions(apiClient, { slug, table: 'core.units' })),
  ])
}
