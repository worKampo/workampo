import { createLazyRoute, createRoute, redirect } from '@tanstack/react-router'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { loadTexts } from '../../../web/_shared/i18n/i18n'
import { rootRoute } from '../../../web/_shared/router/_shared/root-route'
import {
  loadPageLoading,
  withPageLoading,
} from '../../../web/_shared/router/page-loading/page-loading.routes'
import { syncLanguage } from '../../../web/access/language'
import { BackofficeLoader } from '../../_shared/backoffice-loader'

// Everything behind the session: the menu, with the pages inside it.
const workspaceRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'backoffice',
  pendingComponent: BackofficeLoader,
  pendingMs: 300,
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions(context.apiClient))
    if (!me) throw redirect({ to: '/login' })
    await syncLanguage(context, { me })
  },
  loader: async () => {
    await Promise.all([loadTexts('backoffice', 'companies', 'access', 'api'), loadPageLoading()])
  },
}).lazy(() =>
  import('./shell/shell.page').then(({ BackofficeShell }) =>
    createLazyRoute('/backoffice')({ component: BackofficeShell }),
  ),
)

const homeRoute = createRoute({
  getParentRoute: () => workspaceRoute,
  path: '/home',
  staticData: { help: 'bo/home' },
}).lazy(() =>
  import('./home/home.page').then(({ HomePage }) =>
    createLazyRoute('/home')({ component: HomePage }),
  ),
)

const accountRoute = createRoute({
  getParentRoute: () => workspaceRoute,
  path: '/account',
  staticData: { help: 'bo/account' },
  loader: () => loadTexts('account'),
}).lazy(() =>
  import('./account/account.page').then(({ AccountPage }) =>
    createLazyRoute('/account')({ component: AccountPage }),
  ),
)

const startRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  staticData: { help: false, link: false },
  beforeLoad: () => {
    throw redirect({ to: '/home', replace: true })
  },
})

export const workspaceRoutes = [
  startRoute,
  workspaceRoute.addChildren(withPageLoading([homeRoute, accountRoute])),
]
