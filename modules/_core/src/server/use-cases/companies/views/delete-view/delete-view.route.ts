import { Hono } from 'hono'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { deleteView } from './delete-view.logic'

export const deleteViewRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().delete('/views/:id', async (c) => {
  await deleteView(c.env, {
    company: c.var.company,
    limit: changeLimit(c.var.env),
    id: c.req.param('id'),
  })

  return c.body(null, 204)
})
