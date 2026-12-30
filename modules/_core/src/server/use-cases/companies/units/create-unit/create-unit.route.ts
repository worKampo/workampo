import { zValidator } from '@hono/zod-validator'
import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { z } from 'zod'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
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
  // Before the body: a request without a valid key is refused whatever it asks.
  zValidator('header', z.object({ 'idempotency-key': z.uuid() }), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  zValidator('json', createUnitSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    const unit = await createUnit(c.env, {
      company: c.var.company,
      permissions: c.var.permissions,
      by: { userId: c.var.session.userId, requestId: requestIdOf(c) },
      limit: changeLimit(c.var.env),
      idempotencyKey: c.req.valid('header')['idempotency-key'],
      input: c.req.valid('json'),
    })

    return c.json(unit, 201)
  },
)
