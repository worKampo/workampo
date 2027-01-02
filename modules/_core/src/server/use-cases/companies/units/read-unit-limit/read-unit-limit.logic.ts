import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { branchesOf } from '#domain/companies/permissions/can/can'
import { coreLimits, coreModule } from '#module'
import { placesUsage } from '../../_shared/company-usage'
import { withRequest } from '../../_shared/limit-request'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

// The places the company has, of those it may have, and what was asked for. Only for whoever may create one somewhere, so the form warns before
// it is filled in; the creation decides on its own.
export async function readUnitLimit(
  env: GlobalDbEnv,
  { company, permissions, userId }: CompanyVariables & { userId: string },
) {
  if (branchesOf(permissions, coreModule.actions['core.units.manage']).length === 0)
    throw new CompaniesError('companies.forbidden')

  return withRequest(env, {
    usage: await placesUsage(env, company),
    key: coreLimits['core.max-places'].key,
    owner: { tenantId: company.tenantId, userId: null },
    userId,
  })
}
