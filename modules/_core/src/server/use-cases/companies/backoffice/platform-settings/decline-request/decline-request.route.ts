import { Hono } from 'hono'
import { z } from 'zod'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { settingBody, staffActor } from '../_shared/setting-write'
import { declineRequest } from './decline-request.logic'

export const declineRequestRoute = new Hono<BoEnv & { Variables: StaffVariables }>().post(
  '/requests/:id/decline',
  requireStaff,
  settingBody(z.strictObject({ reason: z.string() })),
  async (c) => {
    await declineRequest(c.env, {
      id: c.req.param('id'),
      reason: c.req.valid('json').reason,
      by: staffActor(c),
    })

    return c.body(null, 204)
  },
)
