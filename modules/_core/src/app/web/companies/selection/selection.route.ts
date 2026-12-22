import { createLazyRoute, createRoute, redirect } from '@tanstack/react-router'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { meQueryOptions, replaceSession } from '#app/use-cases/access/me.hook'
import { myCompaniesQueryOptions } from '#app/use-cases/companies/selection/list-my-companies/list-my-companies.hook'
import { rootRoute } from '../../_shared/router/_shared/root-route'
import { syncLanguage } from '../../access/language'

export const companyPickerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/companies',
  // No session, no app: after signing in the person comes back here (@id:companies-91-2).
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions(context.apiClient))
    if (!me) throw redirect({ to: '/login', search: { returnTo: location.href } })
    await syncLanguage(context, { me })
  },
  loader: async ({ context, location }) => {
    try {
      await context.queryClient.ensureQueryData(myCompaniesQueryOptions(context.apiClient))
    } catch (error) {
      // The session expired while me was still cached: the guard let the person in.
      if (errorKeyOf(error) === 'access:errors.unauthenticated') {
        await replaceSession(context.queryClient, null)
        throw redirect({ to: '/login', search: { returnTo: location.href } })
      }
      throw error
    }
  },
}).lazy(() =>
  Promise.all([
    import('./company-picker/company-picker.page'),
    import('../../_shared/account-menu/account-menu.card-screen-account').then((m) =>
      m.preloadAccountMenu(),
    ),
  ]).then(([{ CompanyPickerPage }]) =>
    createLazyRoute('/companies')({ component: CompanyPickerPage }),
  ),
)
