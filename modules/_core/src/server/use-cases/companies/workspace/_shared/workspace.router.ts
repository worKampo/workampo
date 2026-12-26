import { Hono } from 'hono'
import { requireSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { listHistoryRoute } from '../../history/list-history/list-history.route'
import { listPeopleRoute } from '../../history/list-people/list-people.route'
import { readEntryRoute } from '../../history/read-entry/read-entry.route'
import { undoChangeRoute } from '../../history/undo-change/undo-change.route'
import { invitationsRouter } from '../../invitations/_shared/invitations.router'
import { listMembersRoute } from '../../members/list-members/list-members.route'
import { personSummaryRoute } from '../../members/person-summary/person-summary.route'
import { requireMember } from '../../require-member.middleware'
import { unitsRouter } from '../../units/units.router'
import { viewsRouter } from '../../views/views.router'
import { readContextRoute } from '../read-context/read-context.route'

// Session first: without one the answer is 401 before any company lookup.
export const workspaceRouter = new Hono<AppEnv>()
  .use(requireSession, requireMember)
  .route('/', readContextRoute)
  .route('/', unitsRouter)
  .route('/', viewsRouter)
  .route('/', listHistoryRoute)
  .route('/', listPeopleRoute)
  .route('/', readEntryRoute)
  .route('/', undoChangeRoute)
  .route('/', invitationsRouter)
  .route('/', listMembersRoute)
  .route('/', personSummaryRoute)
