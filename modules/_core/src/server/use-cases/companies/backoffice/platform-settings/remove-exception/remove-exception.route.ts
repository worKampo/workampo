import { Hono } from 'hono'
import { z } from 'zod'
import { rowVersion } from '../../../../_shared/row-version'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { settingBody, staffActor } from '../_shared/setting-write'
import { removeException } from './remove-exception.logic'

// A POST and not a DELETE: it brings a reason.
export const removeExceptionRoute = new Hono<BoEnv & { Variables: StaffVariables }>().post(
  '/settings/:id/remove',
  requireStaff,
  settingBody(z.strictObject({ reason: z.string(), version: rowVersion })),
  async (c) => {
    await removeException(c.env, {
      id: c.req.param('id'),
      input: c.req.valid('json'),
      by: staffActor(c),
    })

    return c.body(null, 204)
  },
)
