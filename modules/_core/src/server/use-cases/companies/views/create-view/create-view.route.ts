import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { VIEW_TABLES, viewStateSchema } from '#domain/companies/views/saved-view/saved-view'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { createView } from './create-view.logic'

// The logic trims and checks the name.
const createViewSchema = z.strictObject({
  table: z.enum(VIEW_TABLES),
  name: z.string(),
  state: viewStateSchema,
})

export const createViewRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().post(
  '/views',
  // Before the body: a request without a valid key is refused whatever it asks.
  zValidator('header', z.object({ 'idempotency-key': z.uuid() }), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  zValidator('json', createViewSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(
      await createView(c.env, {
        company: c.var.company,
        limit: changeLimit(c.var.env),
        cap: c.var.env.SAVED_VIEWS_PER_TABLE,
        idempotencyKey: c.req.valid('header')['idempotency-key'],
        input: c.req.valid('json'),
      }),
      201,
    ),
)
