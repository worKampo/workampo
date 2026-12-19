import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { strongestRole } from '#domain/companies/roles/strongest-role'
import { assignmentRepo } from '../../_repo/assignment.d1.repo'
import { companyProfileRepo } from '../../_repo/company-profile.d1.repo'
import { unitRepo } from '../../_repo/unit.d1.repo'
import { completeForCreator } from '../../creation/create-company/complete-in-shard.logic'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

// requireMember completes a half-created company whose shard member is missing (#161). One whose member
// stayed behind is completed here, only when the root is missing too: with the root in place, a missing
// role or profile was removed on purpose and nothing is brought back.
export async function readContext(
  env: GlobalDbEnv,
  { company, userId }: { company: Company; userId: string },
) {
  const context = await contextOf(env, company)
  if (context) return context

  const { tenantId, shardId } = company
  if (await (await unitRepo(env, shardId)).hasRoot(tenantId))
    throw new CompaniesError('companies.not_found')
  if (!(await completeForCreator(env, { company, userId })))
    throw new CompaniesError('companies.not_found')

  const completed = await contextOf(env, company)
  if (!completed) throw new CompaniesError('companies.not_found')

  return completed
}

async function contextOf(env: GlobalDbEnv, { tenantId, slug, name, shardId, memberId }: Company) {
  // The root unit's id is the company's id.
  const assigned = await (await assignmentRepo(env, shardId)).rolesOnUnit({
    tenantId,
    memberId,
    unitId: tenantId,
  })
  // shortcut: until can() in PRD #71
  const role = strongestRole(assigned.map(({ roleKey }) => roleKey))
  if (!role) return undefined

  const defaultLanguage = await (await companyProfileRepo(env, shardId)).findDefaultLanguage(
    tenantId,
  )
  if (!defaultLanguage) return undefined

  return { name, slug, role, defaultLanguage }
}
