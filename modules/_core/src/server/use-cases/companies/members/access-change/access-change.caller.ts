import { requestIdOf } from '@workampo/server/http/request-id'
import type { Context } from 'hono'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import type { Caller } from './access-change.logic'

export type AccessEnv = AppEnv & {
  Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables
}

// Who asks for a change of an access, from the request.
export const callerOf = (c: Context<AccessEnv>): Caller => ({
  company: c.var.company,
  access: c.var.access,
  userId: c.var.session.userId,
  requestId: requestIdOf(c),
  limit: changeLimit(c.var.env),
})
