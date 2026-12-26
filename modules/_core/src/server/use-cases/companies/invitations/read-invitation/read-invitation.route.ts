import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { openInvitation } from '../_shared/open-invitation.logic'

export const readInvitationRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/invitations/:id', async (c) => {
  const { view } = await openInvitation(c.env, {
    reader: {
      company: c.var.company,
      access: c.var.access,
      publicBaseUrl: c.var.env.PUBLIC_BASE_URL,
    },
    id: c.req.param('id'),
  })

  return c.json(view)
})
