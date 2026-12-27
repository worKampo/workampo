import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import { acceptInvitationRoute } from '../accept-invitation/accept-invitation.route'
import { openLinkRoute } from '../open-link/open-link.route'

// The link of an invitation, for whoever is not in the company yet: outside its space.
export const invitationLinksRouter = new Hono<AppEnv>()
  .route('/', openLinkRoute)
  .route('/', acceptInvitationRoute)
