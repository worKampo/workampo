import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { readFirstSteps } from './read-first-steps.logic'

export const readFirstStepsRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & CompanyVariables }
>().get('/first-steps', async (c) =>
  c.json(await readFirstSteps(c.env, { company: c.var.company, permissions: c.var.permissions })),
)
