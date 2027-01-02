import { Hono } from 'hono'
import { requireStaff, type StaffVariables } from '../../../access/require-staff.middleware'
import type { BoEnv } from '../../../env'
import { companyRecord } from './company-record.logic'

// By its id or its code, never by its address, which the company may change.
export const companyRecordRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/companies/:id',
  requireStaff,
  async (c) => c.json(await companyRecord(c.env, c.req.param('id'))),
)
