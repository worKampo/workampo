import { Hono } from 'hono'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { personLimits } from './person-limits.logic'

export const personLimitsRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/users/:id/limits',
  requireStaff,
  async (c) => c.json(await personLimits(c.env, c.req.param('id'))),
)
