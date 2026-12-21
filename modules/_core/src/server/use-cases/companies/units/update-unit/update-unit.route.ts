import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { updateUnit } from './update-unit.logic'

// One field at a time from the field that saves itself, or both; at least one.
const updateUnitSchema = z
  .object({ name: z.string().optional(), kind: z.string().optional() })
  .refine((body) => body.name !== undefined || body.kind !== undefined)

export const updateUnitRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().patch(
  '/units/:id',
  zValidator('json', updateUnitSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(
      await updateUnit(c.env, {
        company: c.var.company,
        access: c.var.access,
        userId: c.var.session.userId,
        id: c.req.param('id'),
        input: c.req.valid('json'),
      }),
    ),
)
