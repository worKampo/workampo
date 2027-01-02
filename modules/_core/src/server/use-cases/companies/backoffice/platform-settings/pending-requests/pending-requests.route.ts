import { Hono } from 'hono'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { pendingRequests } from './pending-requests.logic'

// How many companies and people wait for an answer: the numbers of the menu and what is left to do in Inicio.
export const pendingRequestsRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/requests',
  requireStaff,
  async (c) => c.json(await pendingRequests(c.env)),
)
