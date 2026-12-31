import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { CompaniesError } from '../../errors'
import { type AccessEnv, callerOf } from '../../members/access-change/access-change.caller'
import { transferOwnership } from './transfer-ownership.logic'

export const transferOwnershipRoute = new Hono<AccessEnv>().post(
  '/transfer',
  zValidator('json', z.strictObject({ userId: z.string().min(1) }), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    await transferOwnership(c.env, { company: callerOf(c), to: c.req.valid('json').userId })

    return c.body(null, 204)
  },
)
