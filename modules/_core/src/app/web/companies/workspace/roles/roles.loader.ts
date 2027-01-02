import { rolesQueryOptions } from '#app/use-cases/companies/roles/list-roles/list-roles.hook'
import type { RouterContext } from '../../../_shared/router/_shared/router-context'

// The first load, before the page draws. A failure is left to the page, which says that only this view failed.
export async function loadRoles(
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  slug: string,
): Promise<void> {
  await queryClient.prefetchQuery(rolesQueryOptions(apiClient, slug))
}
