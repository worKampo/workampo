import { createLazyRoute, createRoute, redirect } from '@tanstack/react-router'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { rootRoute } from '../../../web/_shared/router/_shared/root-route'
import type { RouterContext } from '../../../web/_shared/router/_shared/router-context'
import { syncLanguage } from '../../../web/access/language'

declare module '@tanstack/react-router' {
  // As in the app: an email is personal data, so it goes in memory and never in a URL (@id:access-96-1).
  interface HistoryState {
    signInEmail?: string
  }
}

// The same addresses as the app's own sign-in, so what both share (the account menu, a tab of another account) leads
// to the right place in each.
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  staticData: { help: false, link: false },
  beforeLoad: ({ context }) => onlySignedOut(context),
}).lazy(() =>
  import('./login/login.page').then(({ LoginPage }) =>
    createLazyRoute('/login')({ component: LoginPage }),
  ),
)

const codeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login/code',
  staticData: { help: false, link: false },
  beforeLoad: ({ context }) => onlySignedOut(context),
}).lazy(() =>
  import('./code/code.page').then(({ CodePage }) =>
    createLazyRoute('/login/code')({ component: CodePage }),
  ),
)

export const signInRoutes = [loginRoute, codeRoute]

async function onlySignedOut(context: RouterContext) {
  const me = await context.queryClient.ensureQueryData(meQueryOptions(context.apiClient))
  if (me) throw redirect({ to: '/home' })
  await syncLanguage(context, { me })
}
