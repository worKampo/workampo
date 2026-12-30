import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { listRoles } from './list-roles.logic'

export const listRolesRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & CompanyVariables }
>().get('/roles', (c) => c.json(listRoles(c.var.permissions)))
