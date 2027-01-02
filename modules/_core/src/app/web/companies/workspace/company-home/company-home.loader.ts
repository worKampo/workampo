import { firstStepsQueryOptions } from '#app/use-cases/companies/first-steps/read-first-steps/read-first-steps.hook'
import { companyContextQueryOptions } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import type { RouterContext } from '../../../_shared/router/_shared/router-context'
import { seesFirstSteps } from './first-steps/first-steps.hook'

// The first steps are there on the first paint, as they are now: one just done elsewhere is not shown to do. They never
// take the page nor hold it with no connection: without them the home opens the same.
export async function loadHome(
  { queryClient, apiClient }: Pick<RouterContext, 'queryClient' | 'apiClient'>,
  slug: string,
) {
  const company = await queryClient
    .ensureQueryData(companyContextQueryOptions(apiClient, slug))
    .catch(() => undefined)
  if (!seesFirstSteps(company)) return
  await queryClient
    .fetchQuery({
      ...firstStepsQueryOptions(apiClient, slug),
      retry: false,
      networkMode: 'always',
    })
    .catch(() => undefined)
}
