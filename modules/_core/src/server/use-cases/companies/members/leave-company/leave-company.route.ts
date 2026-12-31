import { Hono } from 'hono'
import { requireSession } from '../../../access/require-session.middleware'
import { requireAnyMember } from '../../require-member.middleware'
import { type AccessEnv, callerOf } from '../access-change/access-change.caller'
import { leaveCompany } from './leave-company.logic'

// Who leaves is the session's: the request names nobody.
export const leaveCompanyRoute = new Hono<AccessEnv>().post(
  '/leave',
  requireSession,
  requireAnyMember,
  async (c) => {
    await leaveCompany(c.env, callerOf(c))

    return c.body(null, 204)
  },
)
