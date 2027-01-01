import { can, type MemberPermissions } from '#domain/companies/permissions/can/can'
import { pathOf } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { CompaniesError } from './errors'

// Only who may change the company's own data: the owner, or an administrator of the whole company.
export function requireCompanyEdit(permissions: MemberPermissions, tenantId: string) {
  const action = coreModule.actions['core.company.edit']
  if (!can(permissions, { action, unitPath: pathOf('', tenantId) }))
    throw new CompaniesError('companies.forbidden')
}
