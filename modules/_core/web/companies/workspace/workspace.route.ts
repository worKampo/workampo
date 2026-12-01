import { createLazyRoute, createRoute, notFound, redirect } from '@tanstack/react-router'
import { meQueryOptions, replaceSession } from '@workampo/core/client/access/me'
import { companyContextQueryOptions } from '@workampo/core/client/companies/workspace/read-context'
import { errorKeyOf } from '@workampo/core/client/errors'
import { RouteLoader, rootRoute } from '../../_shared/router/root-route'
import { syncLanguage } from '../../access/language'

const companyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/c/$slug',
  pendingComponent: RouteLoader,
  pendingMs: 300,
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
      await syncLanguage(context, { me, companyDefault: company.defaultLanguage })
    } catch (error) {
      if (errorKeyOf(error) === 'companies:errors.not_found') throw notFound()
      // The session expired while me was still cached: the guard let the person in.
      if (errorKeyOf(error) === 'access:errors.unauthenticated') {
        await replaceSession(context.queryClient, null)
        throw redirect({ to: '/login', search: { returnTo: location.href } })
      }
      throw error
    }
  },
}).lazy(() =>
  import('./company-shell/company-shell.page').then(({ CompanyShell }) =>
    createLazyRoute('/c/$slug')({ component: CompanyShell }),
  ),
)

const companyHomeRoute = createRoute({ getParentRoute: () => companyRoute, path: '/' }).lazy(() =>
  import('./company-home/company-home.page').then(({ CompanyHomePage }) =>
    createLazyRoute('/c/$slug/')({ component: CompanyHomePage }),
  ),
)

// Subpages that do not exist yet sit under the guard, so a link to one survives signing in; the
// index route outranks this splat for the company home itself.
const companySubpageRoute = createRoute({ getParentRoute: () => companyRoute, path: '$' }).lazy(
  () =>
    import('./company-home/company-home.page').then(({ CompanyPageNotFoundPage }) =>
      createLazyRoute('/c/$slug/$')({ component: CompanyPageNotFoundPage }),
    ),
)

export const workspaceRoute = companyRoute.addChildren([companyHomeRoute, companySubpageRoute])
