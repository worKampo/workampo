import { Hono } from 'hono'
import { requireSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { confirmCompanyRoute } from '../../first-steps/confirm-company/confirm-company.route'
import { confirmStructureRoute } from '../../first-steps/confirm-structure/confirm-structure.route'
import { readFirstStepsRoute } from '../../first-steps/read-first-steps/read-first-steps.route'
import { listHistoryRoute } from '../../history/list-history/list-history.route'
import { listPeopleRoute } from '../../history/list-people/list-people.route'
import { readEntryRoute } from '../../history/read-entry/read-entry.route'
import { undoChangeRoute } from '../../history/undo-change/undo-change.route'
import { invitationsRouter } from '../../invitations/_shared/invitations.router'
import { askForCompanyRoute } from '../../limit-requests/ask-for-company/ask-for-company.route'
import { changeAccessRoute } from '../../members/change-access/change-access.route'
import { giveAccessRoute } from '../../members/give-access/give-access.route'
import { listMembersRoute } from '../../members/list-members/list-members.route'
import { personSummaryRoute } from '../../members/person-summary/person-summary.route'
import { removeAccessRoute } from '../../members/remove-access/remove-access.route'
import { removeMemberRoute } from '../../members/remove-member/remove-member.route'
import { requireMember } from '../../require-member.middleware'
import { listRolesRoute } from '../../roles/list-roles/list-roles.route'
import { listOwnerCandidatesRoute } from '../../settings/list-owner-candidates/list-owner-candidates.route'
import { transferOwnershipRoute } from '../../settings/transfer-ownership/transfer-ownership.route'
import { updateCompanyRoute } from '../../settings/update-company/update-company.route'
import { unitsRouter } from '../../units/units.router'
import { viewsRouter } from '../../views/views.router'
import { readContextRoute } from '../read-context/read-context.route'

// Session first: without one the answer is 401 before any company lookup.
export const workspaceRouter = new Hono<AppEnv>()
  .use(requireSession, requireMember)
  .route('/', readContextRoute)
  .route('/', readFirstStepsRoute)
  .route('/', confirmCompanyRoute)
  .route('/', confirmStructureRoute)
  .route('/', updateCompanyRoute)
  .route('/', listOwnerCandidatesRoute)
  .route('/', transferOwnershipRoute)
  .route('/', unitsRouter)
  .route('/', viewsRouter)
  .route('/', listHistoryRoute)
  .route('/', listPeopleRoute)
  .route('/', readEntryRoute)
  .route('/', undoChangeRoute)
  .route('/', invitationsRouter)
  .route('/', askForCompanyRoute)
  .route('/', listMembersRoute)
  .route('/', personSummaryRoute)
  .route('/', giveAccessRoute)
  .route('/', changeAccessRoute)
  .route('/', removeAccessRoute)
  .route('/', removeMemberRoute)
  .route('/', listRolesRoute)
