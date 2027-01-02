import { Hono } from 'hono'
import type { BoEnv } from '../../../env'
import { requireStaff, type StaffVariables } from '../../require-staff.middleware'
import { userRecord } from './user-record.logic'

// By its id or its code, never by its email.
export const userRecordRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/users/:id',
  requireStaff,
  async (c) => c.json(await userRecord(c.env, c.req.param('id'))),
)
