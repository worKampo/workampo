import { Hono } from 'hono'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { settingRecord } from './setting-record.logic'

export const settingRecordRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/settings/:id',
  requireStaff,
  async (c) => c.json(await settingRecord(c.env, c.req.param('id'))),
)
