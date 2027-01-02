import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { readUnitLimit } from './read-unit-limit.logic'

export const readUnitLimitRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/units/limit', async (c) => {
  const { company, permissions, session } = c.var

  return c.json(await readUnitLimit(c.env, { company, permissions, userId: session.userId }))
})
