import type { Language } from '@workampo/i18n'
import { can, type MemberPermissions } from '#domain/companies/permissions/can/can'
import { pathOf } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import type { ChangeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { CopiesEnv } from '../../copies/send-copies/send-copies.logic'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { changeDefaultLanguage } from './update-company.language.logic'
import { renameCompany } from './update-company.rename.logic'

type UpdateCompany = {
  company: CompanyVariables['company']
  permissions: MemberPermissions
  by: AuditActor
  limit: ChangeLimit
  // One at a time, as each field saves itself.
  input: { name: string } | { defaultLanguage: Language }
}

// A setting of the company, changed by whoever may edit it: the owner, or an administrator of the whole company.
export async function updateCompany(
  env: CopiesEnv,
  { permissions, input, ...change }: UpdateCompany,
) {
  const action = coreModule.actions['core.company.edit']
  if (!can(permissions, { action, unitPath: pathOf('', change.company.tenantId) }))
    throw new CompaniesError('companies.forbidden')

  return 'name' in input
    ? renameCompany(env, { ...change, ...input })
    : changeDefaultLanguage(env, { ...change, ...input })
}
