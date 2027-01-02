import { Hono } from 'hono'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { personHistory } from './person-history.logic'

export const personHistoryRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/users/:id/history',
  requireStaff,
  async (c) => c.json(await personHistory(c.env, c.req.param('id'))),
)
