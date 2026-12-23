import { Hono } from 'hono'
import { requireSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { listHistoryRoute } from '../../history/list-history/list-history.route'
import { requireMember } from '../../require-member.middleware'
import { unitsRouter } from '../../units/units.router'
import { readContextRoute } from '../read-context/read-context.route'

// Session first: without one the answer is 401 before any company lookup.
export const workspaceRouter = new Hono<AppEnv>()
  .use(requireSession, requireMember)
  .route('/', readContextRoute)
  .route('/', unitsRouter)
  .route('/', listHistoryRoute)
