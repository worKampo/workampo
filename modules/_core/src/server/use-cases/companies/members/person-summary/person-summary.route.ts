import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { personSummary } from './person-summary.logic'

export const personSummaryRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/people/:userId', async (c) =>
  c.json(
    await personSummary(c.env, {
      company: c.var.company,
      access: c.var.access,
      userId: c.req.param('userId'),
    }),
  ),
)
