import { can, type MemberPermissions } from '#domain/companies/permissions/can/can'
import { pathOf } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { CompaniesError } from '../../errors'

// Only the owner passes the ownership, or reads who may receive it.
export function requireTransfer(permissions: MemberPermissions, tenantId: string) {
  const action = coreModule.actions['core.company.transfer']
  if (!can(permissions, { action, unitPath: pathOf('', tenantId) }))
    throw new CompaniesError('companies.forbidden')
}
