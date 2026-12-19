import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { readContext } from './read-context.logic'

export const readContextRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & CompanyVariables }
>().get('/', async (c) => c.json(await readContext(c.env, c.var.company)))
