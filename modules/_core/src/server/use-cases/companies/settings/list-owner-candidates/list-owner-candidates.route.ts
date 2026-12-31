import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { listOwnerCandidates } from './list-owner-candidates.logic'

export const listOwnerCandidatesRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & CompanyVariables }
>().get('/owner-candidates', async (c) =>
  c.json(
    await listOwnerCandidates(c.env, {
      company: c.var.company,
      permissions: c.var.permissions,
    }),
  ),
)
