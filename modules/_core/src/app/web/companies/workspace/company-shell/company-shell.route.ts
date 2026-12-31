import { createLazyRoute, createRoute, notFound, redirect } from '@tanstack/react-router'
import { lazy } from 'react'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { meQueryOptions, replaceSession } from '#app/use-cases/access/me.hook'
import { companyLeftQueryKey } from '#app/use-cases/companies/_api/query-keys'
import { companyContextQueryOptions } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { openedLanguage } from '#app/use-cases/companies/workspace/read-context/read-context.opened-language'
import { RouteLoader, rootRoute } from '../../../_shared/router/_shared/root-route'
import { loadPageLoading } from '../../../_shared/router/page-loading/page-loading.routes'
import { syncLanguage } from '../../../access/language'

// Loaded only when a 403 comes: the signed-in shell's initial JS has a budget.
const CompanyForbidden = lazy(() =>
  import('./_shared/company-forbidden.page').then(({ CompanyForbidden }) => ({
    default: CompanyForbidden,
  })),
)

// A company: who may enter, its language and the shell around its pages (workspace.route.ts).
export const companyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/c/$slug',
  pendingComponent: RouteLoader,
  pendingMs: 300,
  // The 403 of any page of the company names it and goes to its home (ticket #103).
  staticData: { forbidden: CompanyForbidden },
  // No session, no app: after signing in the person comes back to the page they asked for
  // (@id:companies-90-13, @id:access-91-1).
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions(context.apiClient))
    if (!me) throw redirect({ to: '/login', search: { returnTo: location.href } })
  },
  // Loaded here rather than on mount: the router fetches once, while the page's query would retry a 404.
  // The language is synced here, not in beforeLoad, because the company default arrives with the context.
  loader: async ({ context, params, location }) => {
    try {
      const company = await context.queryClient.ensureQueryData(
        companyContextQueryOptions(context.apiClient, params.slug),
      )
      const me = await context.queryClient.ensureQueryData(meQueryOptions(context.apiClient))
      const companyDefault = openedLanguage(context.queryClient, company)
      await syncLanguage(context, { me, companyDefault })
    } catch (error) {
      // Removed while they had it open, the page says so with the company's name (@id:companies-414-2).
      if (errorKeyOf(error) === 'companies:errors.not_found')
        throw context.queryClient.getQueryData(companyLeftQueryKey(params.slug)) ?? notFound()
      // The session expired while me was still cached: the guard let the person in.
      if (errorKeyOf(error) === 'access:errors.unauthenticated') {
        await replaceSession(context.queryClient, null)
        throw redirect({ to: '/login', search: { returnTo: location.href } })
      }
      throw error
    }
  },
}).lazy(async () => {
  const [{ CompanyShell }] = await Promise.all([import('./company-shell.page'), loadPageLoading()])

  return createLazyRoute('/c/$slug')({ component: CompanyShell })
})
