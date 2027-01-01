import { rootRoute } from '../web/_shared/router/_shared/root-route'
import { signInRoutes } from './access/sign-in/sign-in.route'
import { workspaceRoutes } from './access/workspace/workspace.route'

// The backoffice's pages. Its router is not the registered one: the types of links are those of the app's, which has
// these same addresses.
export const boRouteTree = rootRoute.addChildren([...signInRoutes, ...workspaceRoutes])
