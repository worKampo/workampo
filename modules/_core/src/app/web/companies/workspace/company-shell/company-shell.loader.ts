import { notFound, redirect } from '@tanstack/react-router'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { meQueryOptions, replaceSession } from '#app/use-cases/access/me.hook'
import { companyLeftQueryKey } from '#app/use-cases/companies/_api/query-keys'
import { companyContextQueryOptions } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { openedLanguage } from '#app/use-cases/companies/workspace/read-context/read-context.opened-language'
import type { RouterContext } from '../../../_shared/router/_shared/router-context'
import { syncLanguage } from '../../../access/language'

// Loaded here rather than on mount: the router fetches once, while the page's query would retry a 404.
// The language is synced here, not in beforeLoad, because the company default arrives with the context.
export async function loadCompany(
  context: Pick<RouterContext, 'apiClient' | 'queryClient' | 'browser'>,
  { slug, returnTo }: { slug: string; returnTo: string },
): Promise<void> {
  const { apiClient, queryClient } = context
  try {
    const company = await queryClient.ensureQueryData(companyContextQueryOptions(apiClient, slug))
    const me = await queryClient.ensureQueryData(meQueryOptions(apiClient))
    await syncLanguage(context, { me, companyDefault: openedLanguage(queryClient, company) })
  } catch (error) {
    // Removed while they had it open, the page says so with the company's name (@id:companies-414-2).
    if (errorKeyOf(error) === 'companies:errors.not_found')
      throw queryClient.getQueryData(companyLeftQueryKey(slug)) ?? notFound()
    // The session expired while me was still cached: the guard let the person in.
    if (errorKeyOf(error) === 'access:errors.unauthenticated') {
      await replaceSession(queryClient, null)
      throw redirect({ to: '/login', search: { returnTo } })
    }
    throw error
  }
}
