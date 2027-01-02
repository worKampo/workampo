import { Hono } from 'hono'
import { requireStaff, type StaffVariables } from '../../../access/require-staff.middleware'
import type { BoEnv } from '../../../env'
import { companyHistory } from './company-history.logic'

// By its id or its code, as its record.
export const companyHistoryRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/companies/:id/history',
  requireStaff,
  async (c) => c.json(await companyHistory(c.env, c.req.param('id'))),
)
