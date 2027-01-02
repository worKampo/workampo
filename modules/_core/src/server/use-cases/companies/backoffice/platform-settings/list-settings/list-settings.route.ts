import { zValidator } from '@hono/zod-validator'
import { listQuerySchema } from '@workampo/server/http/list-query'
import { Hono } from 'hono'
import { platformSettingsList } from '#domain/companies/platform-settings/platform-settings'
import { requireStaff, type StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { CompaniesError } from '../../../errors'
import { listSettings } from './list-settings.logic'

export const listSettingsRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/settings',
  requireStaff,
  zValidator('query', listQuerySchema(platformSettingsList), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(
      await listSettings(c.env, { query: c.req.valid('query'), userId: c.get('staff').userId }),
    ),
)
