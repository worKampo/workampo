import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { readContext } from './read-context.logic'

export const readContextRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/', async (c) =>
  c.json(
    await readContext(c.env, {
      company: c.var.company,
      permissions: c.var.permissions,
      userId: c.var.session.userId,
      requestId: requestIdOf(c),
    }),
  ),
)
