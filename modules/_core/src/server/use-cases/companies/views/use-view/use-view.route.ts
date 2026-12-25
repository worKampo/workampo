import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { VIEW_TABLES, viewKeySchema } from '#domain/companies/views/saved-view/saved-view'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { rememberView } from './use-view.logic'

export const useViewRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().patch(
  '/views/last',
  zValidator(
    'json',
    z.strictObject({ table: z.enum(VIEW_TABLES), view: viewKeySchema }),
    (result) => {
      if (!result.success) throw new CompaniesError('companies.invalid_request')
    },
  ),
  async (c) => {
    await rememberView(c.env, {
      company: c.var.company,
      limit: changeLimit(c.var.env),
      input: c.req.valid('json'),
    })

    return c.body(null, 204)
  },
)
