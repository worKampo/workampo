import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import { cancelInvitationRoute } from '../cancel-invitation/cancel-invitation.route'
import { createInvitationsRoute } from '../create-invitations/create-invitations.route'
import { invitationAccessRoutes } from '../invitation-access-change/invitation-access-change.route'
import { readInvitationRoute } from '../read-invitation/read-invitation.route'
import { readInvitationLimitRoute } from '../read-invitation-limit/read-invitation-limit.route'
import { renewInvitationRoute } from '../renew-invitation/renew-invitation.route'

// Behind requireSession and requireMember, mounted by the workspace router.
export const invitationsRouter = new Hono<AppEnv>()
  .route('/', createInvitationsRoute)
  // Before the one that reads an invitation, whose id takes any name.
  .route('/', readInvitationLimitRoute)
  .route('/', readInvitationRoute)
  .route('/', renewInvitationRoute)
  .route('/', cancelInvitationRoute)
  .route('/', invitationAccessRoutes)
