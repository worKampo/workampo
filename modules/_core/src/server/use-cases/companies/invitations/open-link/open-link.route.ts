import { Hono } from 'hono'
import { tenantUrl } from '../../../_shared/tenancy/tenant-url/tenant-url'
import { readSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { linkBody } from '../_shared/link-body'
import { openLink } from './open-link.logic'

// Public: whoever has the link may read it, with a session or without.
export const openLinkRoute = new Hono<AppEnv>().post('/invitations/open', linkBody, async (c) => {
  const session = await readSession(c)
  const opened = await openLink(c.env, {
    token: c.req.valid('json').token,
    userId: session?.userId ?? null,
  })
  if (opened.state !== 'member') return c.json(opened)

  const { env } = c.var
  const { slug, ...member } = opened

  return c.json({
    ...member,
    url: tenantUrl(slug, '/', {
      mode: env.TENANT_ROUTING,
      publicBaseUrl: env.PUBLIC_BASE_URL,
      hostSuffix: env.TENANT_HOST_SUFFIX,
    }),
  })
})
