import { zValidator } from '@hono/zod-validator'
import { LANGUAGES } from '@workampo/i18n'
import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { z } from 'zod'
import { nameSchema } from '#domain/_shared/name-schema/name-schema'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import { rowVersion } from '../../../_shared/row-version'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { updateCompany } from './update-company.logic'

// One setting at a time: each field saves itself, with the version of the row it is in: the `version` of the context
// for the name, its `configVersion` for the rest.
const updateCompanySchema = z.union([
  z.strictObject({ name: nameSchema, version: rowVersion }),
  z.strictObject({ defaultLanguage: z.enum(LANGUAGES), version: rowVersion }),
  // Which ones it may be depends on the country of the company: its logic says.
  z.strictObject({ timeZone: z.string(), version: rowVersion }),
])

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
