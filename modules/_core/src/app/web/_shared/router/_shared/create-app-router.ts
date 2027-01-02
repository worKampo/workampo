import {
  type AnyRoute,
  createRouter,
  defaultStringifySearch,
  type RouterHistory,
} from '@tanstack/react-router'
import { reloadOnNavigation } from '../../new-version/reload-on-navigation/reload-on-navigation'
import { RouteError } from './route-error'
import type { RouterContext } from './router-context'

export function createAppRouter<TRouteTree extends AnyRoute>({
  routeTree,
  context,
  history,
}: {
  routeTree: TRouteTree
  context: RouterContext
  history?: RouterHistory
}) {
  // Hovering or focusing a link downloads its screen (ADR-0073 point 4).
  const router = createRouter({
    routeTree,
    context,
    defaultPreload: 'intent',
    // A 403 stays inside the layout; every other error goes up to the root's 500 page.
    defaultErrorComponent: RouteError,
    // A slash needs no escaping in a query, so returnTo reads as a path: ?returnTo=/c/northwind/.
    stringifySearch: (search) => defaultStringifySearch(search).replaceAll('%2F', '/'),
    ...(history && { history }),
  })
  reloadOnNavigation({ router, watch: context.versionWatch, ...context.browser })
  // After the entry bundle, which has a budget: nobody changes page before it is here. Without it the pages still open.
  import('../../page-title-focus/page-title-focus')
    .then(({ focusOnNavigation }) => focusOnNavigation(router))
    .catch(() => {})

  return router
}
