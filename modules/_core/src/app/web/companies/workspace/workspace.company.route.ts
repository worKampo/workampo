import { createLazyRoute, createRoute, redirect } from '@tanstack/react-router'
import { lazy } from 'react'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { RouteLoader, rootRoute } from '../../_shared/router/_shared/root-route'
import { loadPageLoading } from '../../_shared/router/page-loading/page-loading.routes'
import { loadCompany } from './company-shell/company-shell.loader'

// Loaded only when a 403 comes: the signed-in shell's initial JS has a budget.
const CompanyForbidden = lazy(() =>
  import('./company-shell/_shared/company-forbidden.page').then(({ CompanyForbidden }) => ({
    default: CompanyForbidden,
  })),
)

// The company around its pages, which workspace.route.ts lists.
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
  loader: ({ context, params, location }) =>
    loadCompany(context, { slug: params.slug, returnTo: location.href }),
}).lazy(async () => {
  const [{ CompanyShell }] = await Promise.all([
    import('./company-shell/company-shell.page'),
    loadPageLoading(),
  ])

  return createLazyRoute('/c/$slug')({ component: CompanyShell })
})
