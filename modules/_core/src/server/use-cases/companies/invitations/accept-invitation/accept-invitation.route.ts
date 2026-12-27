import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import { tenantUrl } from '../../../_shared/tenancy/tenant-url/tenant-url'
import { requireSession, type SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { linkBody } from '../_shared/link-body'
import { acceptInvitation } from './accept-invitation.logic'

export const acceptInvitationRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables }
>().post('/invitations/accept', requireSession, linkBody, async (c) => {
  const { env } = c.var
  const { company, accesses } = await acceptInvitation(c.env, {
    token: c.req.valid('json').token,
    userId: c.var.session.userId,
    requestId: requestIdOf(c),
    limit: changeLimit(env),
  })

  return c.json({
    companyName: company.name,
    url: tenantUrl(company.slug, '/', {
      mode: env.TENANT_ROUTING,
      publicBaseUrl: env.PUBLIC_BASE_URL,
      hostSuffix: env.TENANT_HOST_SUFFIX,
    }),
    accesses,
  })
})
