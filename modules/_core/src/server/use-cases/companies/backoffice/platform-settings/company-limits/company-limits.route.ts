import { Hono } from 'hono'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { companyLimits } from './company-limits.logic'

// By its id or its code, as its record.
export const companyLimitsRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/companies/:id/limits',
  requireStaff,
  async (c) => c.json(await companyLimits(c.env, c.req.param('id'))),
)
