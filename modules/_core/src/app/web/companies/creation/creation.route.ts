import { createLazyRoute, createRoute, redirect } from '@tanstack/react-router'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { companyAddressQueryOptions } from '#app/use-cases/companies/creation/address/address.hook'
import { rootRoute } from '../../_shared/router/_shared/root-route'
import { syncLanguage } from '../../access/language'

declare module '@tanstack/react-router' {
  // Mi cuenta led to creating a company, so its way back is there: inside the company of `slug`, or outside any.
  interface HistoryState {
    fromAccount?: { slug?: string | undefined }
  }
}

export const newCompanyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/companies/new',
  // No session, no app: after signing in the person comes back here (@id:companies-90-13). Fetched, not
  // read from the cache: the user that sign-in caches has no name, and the form asks for it.
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.fetchQuery(meQueryOptions(context.apiClient))
    if (!me) throw redirect({ to: '/login', search: { returnTo: location.href } })
    await syncLanguage(context, { me })
  },
  // The address line is there on the first paint (@id:companies-328-2). Without it the form still
  // works: the line just does not show, so a failed read never blocks creating a company, and it is
  // not retried here, which would hold the screen back.
  loader: async ({ context }) => {
    await context.queryClient
      .ensureQueryData({ ...companyAddressQueryOptions(context.apiClient), retry: false })
      .catch(() => undefined)
  },
}).lazy(() =>
  Promise.all([
    import('./new-company/new-company.page'),
    import('../../_shared/account-menu/account-menu.card-screen-account').then((m) =>
      m.preloadAccountMenu(),
    ),
  ]).then(([{ NewCompanyPage }]) =>
    createLazyRoute('/companies/new')({ component: NewCompanyPage }),
  ),
)
