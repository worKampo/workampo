import { zValidator } from '@hono/zod-validator'
import { listCounts } from '@workampo/protocol/list-query'
import { listQuerySchema } from '@workampo/server/http/list-query'
import { Hono } from 'hono'
import { myCompaniesList } from '#domain/companies/selection/_shared/my-companies-list'
import { tenantUrl } from '../../../_shared/tenancy/tenant-url/tenant-url'
import { requireSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import { listMyCompanies } from './list-my-companies.logic'

export const listMyCompaniesRoute = new Hono<AppEnv>().get(
  '/companies',
  requireSession,
  zValidator('query', listQuerySchema(myCompaniesList), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    const { env } = c.var
    const { companies, total } = await listMyCompanies(c.env, {
      userId: c.var.session.userId,
      query: c.req.valid('query'),
    })
    const urlOptions = {
      mode: env.TENANT_ROUTING,
      publicBaseUrl: env.PUBLIC_BASE_URL,
      hostSuffix: env.TENANT_HOST_SUFFIX,
    }

    return c.json({
      // Only these keys: no internal id of the server leaves.
      items: companies.map(({ name, slug, altKey, role }) => ({
        name,
        slug,
        altKey,
        url: tenantUrl(slug, '/', urlOptions),
        role,
      })),
      total,
      counts: listCounts(myCompaniesList, {}),
    })
  },
)
