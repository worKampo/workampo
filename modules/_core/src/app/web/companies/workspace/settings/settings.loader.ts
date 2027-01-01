import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { companyContextQueryOptions } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import type { RouterContext } from '../../../_shared/router/_shared/router-context'

// The page asks the API for nothing of its own, so the 403 of whoever may not change the company is said here, from
// their role in the whole company. A company that does not load is its own route's to say.
export async function loadSettings(
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  slug: string,
): Promise<void> {
  const company = await queryClient
    .ensureQueryData(companyContextQueryOptions(apiClient, slug))
    .catch(() => undefined)
  if (company && company.role !== 'owner' && company.role !== 'admin') {
    throw new ApiError({ code: 'companies.forbidden', status: 403 })
  }
}
