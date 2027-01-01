import { myCompaniesQueryOptions } from '#app/use-cases/companies/selection/list-my-companies/list-my-companies.hook'
import type { RouterContext } from '../../../_shared/router/_shared/router-context'

// There on the first paint. A failure never takes the page: the email and the language do not depend on it, and the
// list asks again and says its own.
export async function loadMyCompanies({
  queryClient,
  apiClient,
}: Pick<RouterContext, 'queryClient' | 'apiClient'>) {
  await queryClient
    .ensureQueryData({ ...myCompaniesQueryOptions(apiClient), retry: false })
    .catch(() => undefined)
}
