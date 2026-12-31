import { createLazyRoute, createRoute, redirect } from '@tanstack/react-router'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { loadTexts } from '../../_shared/i18n/i18n'
import { rootRoute } from '../../_shared/router/_shared/root-route'
import { syncLanguage } from '../../access/language'

// Mi cuenta with no company open, so with no menu; inside one it is a page of workspace.route.ts.
export const outsideAccountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/account',
  staticData: { help: 'account' },
  // No session, no app: after signing in the person comes back here.
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions(context.apiClient))
    if (!me) throw redirect({ to: '/login', search: { returnTo: location.href } })
    await syncLanguage(context, { me })
  },
  loader: async ({ context }) => {
    await Promise.all([
      loadTexts('account'),
      import('./account/account.loader').then(({ loadMyCompanies }) => loadMyCompanies(context)),
    ])
  },
}).lazy(() =>
  Promise.all([
    import('./account/account.outside.page'),
    import('../../_shared/account-menu/account-menu.card-screen-account').then((m) =>
      m.preloadAccountMenu(),
    ),
  ]).then(([{ AccountOutsidePage }]) =>
    createLazyRoute('/account')({ component: AccountOutsidePage }),
  ),
)
