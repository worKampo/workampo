import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { listUnits } from './list-units.logic'

export const listUnitsRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/units', async (c) =>
  c.json(await listUnits(c.env, { company: c.var.company, permissions: c.var.permissions })),
)
