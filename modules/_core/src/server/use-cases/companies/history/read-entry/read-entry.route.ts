import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { requireHistory } from '../_shared/require-history.middleware'
import { readEntry } from './read-entry.logic'

export const readEntryRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/history/:id', requireHistory, async (c) =>
  c.json(
    await readEntry(c.env, {
      company: c.var.company,
      permissions: c.var.permissions,
      id: c.req.param('id'),
    }),
  ),
)
