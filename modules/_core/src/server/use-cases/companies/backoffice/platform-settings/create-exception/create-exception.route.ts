import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { SETTING_KEYS } from '#domain/companies/platform-settings/platform-settings-list'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { CompaniesError } from '../../../errors'
import { settingBody, staffActor, valueSchema } from '../_shared/setting-write'
import { createException } from './create-exception.logic'

const createExceptionSchema = z.strictObject({
  key: z.enum(SETTING_KEYS),
  companyId: z.string().min(1).nullable(),
  personId: z.string().min(1).nullable(),
  value: valueSchema,
  reason: z.string(),
})

export const createExceptionRoute = new Hono<BoEnv & { Variables: StaffVariables }>().post(
  '/settings',
  requireStaff,
  zValidator('header', z.object({ 'idempotency-key': z.uuid() }), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  settingBody(createExceptionSchema),
  async (c) =>
    c.json(
      await createException(c.env, {
        id: c.req.valid('header')['idempotency-key'],
        input: c.req.valid('json'),
        by: staffActor(c),
      }),
      201,
    ),
)
