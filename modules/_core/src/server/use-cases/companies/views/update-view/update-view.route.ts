import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { viewStateSchema } from '#domain/companies/views/saved-view/saved-view'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { updateView } from './update-view.logic'

// «Renombrar vista» sends the name and «Guardar cambios» the state; at least one.
const updateViewSchema = z
  .strictObject({ name: z.string().optional(), state: viewStateSchema.optional() })
  .refine((body) => body.name !== undefined || body.state !== undefined)

export const updateViewRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().patch(
  '/views/:id',
  zValidator('json', updateViewSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(
      await updateView(c.env, {
        company: c.var.company,
        limit: changeLimit(c.var.env),
        id: c.req.param('id'),
        input: c.req.valid('json'),
      }),
    ),
)
