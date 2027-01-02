import { rootRoute } from '../web/_shared/router/_shared/root-route'
import { withPageLoading } from '../web/_shared/router/page-loading/page-loading.routes'
import { usersRoute } from './access/all-users/all-users.route'
import { signInRoutes } from './access/sign-in/sign-in.route'
import { startRoute, workspacePages, workspaceRoute } from './access/workspace/workspace.route'
import { companiesRoute } from './companies/all-companies/all-companies.route'
import { settingsRoute } from './companies/platform-settings/platform-settings.route'

// The backoffice's pages; those behind the session go inside its menu. Its router is not the registered one: the types
// of links are those of the app's, which has these same addresses.
export const boRouteTree = rootRoute.addChildren([
  ...signInRoutes,
  startRoute,
  workspaceRoute.addChildren(
    withPageLoading([
      ...workspacePages,
      companiesRoute(workspaceRoute),
      usersRoute(workspaceRoute),
      settingsRoute(workspaceRoute),
    ]),
  ),
])
