import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { readUnitLimit } from './read-unit-limit.logic'

export const readUnitLimitRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & CompanyVariables }
>().get('/units/limit', async (c) => {
  const { company, permissions } = c.var

  return c.json(await readUnitLimit(c.env, { company, permissions }))
})
