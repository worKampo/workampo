import { toProblem } from '@workampo/server/http/problem-json'
import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { creationRouter } from './creation/_shared/creation.router'
import { invitationLinksRouter } from './invitations/_shared/links.router'
import { leaveCompanyRoute } from './members/leave-company/leave-company.route'
import { selectionRouter } from './selection/_shared/selection.router'
import { workspaceRouter } from './workspace/_shared/workspace.router'

export const companiesRouter = new Hono<AppEnv>()
  .route('/', creationRouter)
  .route('/', selectionRouter)
  .route('/', invitationLinksRouter)
  // Before the workspace, whose guard refuses a member with no active access: they may leave too.
  .route('/t/:slug/', leaveCompanyRoute)
  // The trailing slash keeps GET /api/t/:slug/ itself a route: mergePath drops a lone '/'.
  .route('/t/:slug/', workspaceRouter)
  // Domain errors become problem+json; anything else goes on to the app's handler and Sentry.
  .onError((error) => {
    const problem = toProblem(error)
    if (!problem) throw error

    return problem
  })
