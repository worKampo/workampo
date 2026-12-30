import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { undoChange } from './undo-change.logic'

export const undoChangeRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().post('/history/:id/undo', async (c) =>
  c.json(
    await undoChange(c.env, {
      company: c.var.company,
      permissions: c.var.permissions,
      by: { userId: c.var.session.userId, requestId: requestIdOf(c) },
      limit: changeLimit(c.var.env),
      id: c.req.param('id'),
    }),
  ),
)
