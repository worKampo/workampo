import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { createUnit } from './create-unit.logic'

// The shape only: the domain trims and checks the name and the kind in the logic.
const createUnitSchema = z.object({
  parentId: z.string().min(1),
  name: z.string(),
  kind: z.string(),
})

export const createUnitRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().post(
  '/units',
  zValidator('json', createUnitSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    const unit = await createUnit(c.env, {
      company: c.var.company,
      userId: c.var.session.userId,
      input: c.req.valid('json'),
    })

    return c.json(unit, 201)
  },
)
