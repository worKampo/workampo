import { Hono } from 'hono'
import { normalizeAltKey } from '#domain/_shared/alt-key/alt-key'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { openInvitation } from '../_shared/open-invitation.logic'

export const readInvitationRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/invitations/:id', async (c) => {
  // The id or the code (ADR-0098): neither can be mistaken for the other.
  const id = c.req.param('id')
  const altKey = normalizeAltKey(id)
  const { view } = await openInvitation(c.env, {
    reader: {
      company: c.var.company,
      permissions: c.var.permissions,
      publicBaseUrl: c.var.env.PUBLIC_BASE_URL,
    },
    ref: altKey === null ? { by: 'id', value: id } : { by: 'altKey', value: altKey },
  })

  return c.json(view)
})
