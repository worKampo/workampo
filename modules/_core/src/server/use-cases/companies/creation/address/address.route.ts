import { Hono } from 'hono'
import type { AppEnv } from '../../../_shared/http/app-env'
import { requireSession } from '../../../access/require-session.middleware'
import { companyAddress } from './company-address.logic'

export const addressRoute = new Hono<AppEnv>().get('/companies/address', requireSession, (c) => {
  const { env } = c.var

  return c.json(
    companyAddress({
      mode: env.TENANT_ROUTING,
      publicBaseUrl: env.PUBLIC_BASE_URL,
      hostSuffix: env.TENANT_HOST_SUFFIX,
    }),
  )
})
