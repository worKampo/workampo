import { createMiddleware } from 'hono/factory'
import { holdsAnywhere } from '#domain/companies/permissions/can/can'
import { coreModule } from '#module'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

// The whole company's history or none of it: the action is the company's, so it needs an access on the root. It
// runs before anything of the request is read: whoever may not see the history gets the 403 whatever they ask.
export const requireHistory = createMiddleware<{
  Bindings: AppEnv['Bindings']
  Variables: AppEnv['Variables'] & CompanyVariables
}>(async (c, next) => {
  if (!holdsAnywhere(c.var.permissions, coreModule.actions['core.history.view']))
    throw new CompaniesError('companies.forbidden')
  await next()
})
