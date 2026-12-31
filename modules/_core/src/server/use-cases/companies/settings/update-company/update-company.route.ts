import { zValidator } from '@hono/zod-validator'
import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { z } from 'zod'
import { nameSchema } from '#domain/_shared/name-schema/name-schema'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { updateCompany } from './update-company.logic'

const updateCompanySchema = z.strictObject({ name: nameSchema })

export const updateCompanyRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().patch(
  '/',
  zValidator('json', updateCompanySchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(
      await updateCompany(c.env, {
        company: c.var.company,
        permissions: c.var.permissions,
        by: { userId: c.var.session.userId, requestId: requestIdOf(c) },
        limit: changeLimit(c.var.env),
        input: c.req.valid('json'),
      }),
    ),
)
