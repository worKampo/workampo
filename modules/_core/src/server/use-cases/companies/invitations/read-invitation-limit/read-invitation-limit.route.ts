import { Hono } from 'hono'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { readInvitationLimit } from './read-invitation-limit.logic'

export const readInvitationLimitRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/invitations/limit', async (c) => {
  const { company, permissions, session, env } = c.var

  return c.json(
    await readInvitationLimit(c.env, {
      company,
      permissions,
      userId: session.userId,
      limit: changeLimit(env),
    }),
  )
})
