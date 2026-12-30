import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { cancelInvitation } from './cancel-invitation.logic'

export const cancelInvitationRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().post('/invitations/:id/cancel', async (c) => {
  await cancelInvitation(c.env, {
    reader: {
      company: c.var.company,
      permissions: c.var.permissions,
      publicBaseUrl: c.var.env.PUBLIC_BASE_URL,
    },
    by: { userId: c.var.session.userId, requestId: requestIdOf(c) },
    limit: changeLimit(c.var.env),
    id: c.req.param('id'),
  })

  return c.body(null, 204)
})
