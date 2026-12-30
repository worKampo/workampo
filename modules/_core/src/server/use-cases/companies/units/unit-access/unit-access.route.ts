import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { unitAccess } from './unit-access.logic'

export const unitAccessRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/units/:id/access', async (c) =>
  c.json(
    await unitAccess(c.env, {
      company: c.var.company,
      permissions: c.var.permissions,
      id: c.req.param('id'),
    }),
  ),
)
