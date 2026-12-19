import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { strongestRole } from '#domain/companies/roles/strongest-role'
import { assignmentRepo } from '../../_repo/assignment.d1.repo'
import { companyProfileRepo } from '../../_repo/company-profile.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

// A half-created company was already completed for its creator by requireMember (#161).
export async function readContext(
  env: GlobalDbEnv,
  { tenantId, slug, name, shardId, memberId }: Company,
) {
  // The root unit's id is the company's id.
  const assigned = await (await assignmentRepo(env, shardId)).rolesOnUnit({
    tenantId,
    memberId,
    unitId: tenantId,
  })
  // shortcut: until can() in PRD #71
  const role = strongestRole(assigned.map(({ roleKey }) => roleKey))
  if (!role) throw new CompaniesError('companies.not_found')

  const defaultLanguage = await (await companyProfileRepo(env, shardId)).findDefaultLanguage(
    tenantId,
  )
  if (!defaultLanguage) throw new CompaniesError('companies.not_found')

  return { name, slug, role, defaultLanguage }
}
