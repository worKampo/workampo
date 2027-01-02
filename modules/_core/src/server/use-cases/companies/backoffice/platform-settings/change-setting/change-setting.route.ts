import { Hono } from 'hono'
import { z } from 'zod'
import { rowVersion } from '../../../../_shared/row-version'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { settingBody, staffActor, valueSchema } from '../_shared/setting-write'
import { changeSetting } from './change-setting.logic'

export const changeSettingRoute = new Hono<BoEnv & { Variables: StaffVariables }>().patch(
  '/settings/:id',
  requireStaff,
  settingBody(z.strictObject({ value: valueSchema, reason: z.string(), version: rowVersion })),
  async (c) =>
    c.json(
      await changeSetting(c.env, {
        id: c.req.param('id'),
        input: c.req.valid('json'),
        staff: c.var.staff,
        by: staffActor(c),
      }),
    ),
)
