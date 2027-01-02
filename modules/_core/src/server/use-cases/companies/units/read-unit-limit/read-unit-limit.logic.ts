import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { branchesOf } from '#domain/companies/permissions/can/can'
import { coreModule } from '#module'
import { placesUsage } from '../../_shared/company-usage'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

// The places the company has, of those it may have. Only for whoever may create one somewhere, so the form warns before
// it is filled in; the creation decides on its own.
export async function readUnitLimit(env: GlobalDbEnv, { company, permissions }: CompanyVariables) {
  if (branchesOf(permissions, coreModule.actions['core.units.manage']).length === 0)
    throw new CompaniesError('companies.forbidden')

  return placesUsage(env, company)
}
