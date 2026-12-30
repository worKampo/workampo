import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { personSummary } from './person-summary.logic'

export const personSummaryRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/people/:id', async (c) =>
  c.json(
    await personSummary(c.env, {
      company: c.var.company,
      permissions: c.var.permissions,
      userId: c.req.param('id'),
    }),
  ),
)
