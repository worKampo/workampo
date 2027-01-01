import { Hono } from 'hono'
import { type AccessEnv, callerOf } from '../../members/access-change/access-change.caller'
import { confirmCompany } from './confirm-company.logic'

export const confirmCompanyRoute = new Hono<AccessEnv>().post('/first-steps/confirm', async (c) => {
  await confirmCompany(c.env, callerOf(c))

  return c.body(null, 204)
})
