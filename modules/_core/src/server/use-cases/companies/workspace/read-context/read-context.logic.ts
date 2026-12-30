import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { holdsAnywhere, type MemberPermissions } from '#domain/companies/permissions/can/can'
import { strongestRole } from '#domain/companies/roles/strongest-role/strongest-role'
import { coreModule } from '#module'
import { companyProfileRepo } from '../../_repo/company-profile.d1.repo'
import { memberAccessRepo } from '../../_repo/member-access.d1.repo'
import { unitRepo } from '../../_repo/unit.d1.repo'
import { completeForCreator } from '../../creation/create-company/create-company.complete-in-shard.logic'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

// requireMember completes a half-created company whose shard member is missing (#161). One whose member
// stayed behind is completed here, only when the root is missing too: with the root in place, a missing
// role or profile was removed on purpose and nothing is brought back.
export async function readContext(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    userId,
    requestId,
  }: { company: Company; permissions: MemberPermissions; userId: string; requestId: string },
) {
  const context = await contextOf(env, { company, permissions })
  if (context) return context

  const { tenantId, shardId } = company
  if (await (await unitRepo(env, shardId)).hasRoot(tenantId))
    throw new CompaniesError('companies.not_found')
  if (!(await completeForCreator(env, { company, userId, requestId })))
    throw new CompaniesError('companies.not_found')

  const completed = await contextOf(env, { company, permissions })
  if (!completed) throw new CompaniesError('companies.not_found')

  return completed
}

async function contextOf(
  env: GlobalDbEnv,
  { company, permissions }: { company: Company; permissions: MemberPermissions },
) {
  const { tenantId, slug, name, altKey, shardId, memberId } = company
  const role = await roleOf(env, { tenantId, shardId, memberId })
  if (role === undefined) return undefined

  const defaultLanguage = await (await companyProfileRepo(env, shardId)).findDefaultLanguage(
    tenantId,
  )
  if (!defaultLanguage) return undefined

  // Whether Equipo opens for them. The creator completed right now had no access yet when the request read it.
  const seesPeople =
    role === 'owner' || holdsAnywhere(permissions, coreModule.actions['core.members.view'])

  return { name, slug, altKey, role, defaultLanguage, seesPeople }
}

// The strongest role on the root, whose id is the company's id: the role of the whole company. A member
// whose accesses all lie below the root enters with none (null); one with no access on an active unit
// is undefined.
async function roleOf(
  env: GlobalDbEnv,
  { tenantId, shardId, memberId }: { tenantId: string; shardId: string; memberId: string },
) {
  const assignments = await memberAccessRepo(env, shardId)
  const assigned = await assignments.rolesOnUnit({ tenantId, memberId, unitId: tenantId })
  // shortcut: until can() in PRD #71
  const role = strongestRole(assigned.map(({ roleKey }) => roleKey))
  if (role) return role
  const below = (await assignments.ofMember({ tenantId, memberId })).filter(
    ({ unitIsActive }) => unitIsActive,
  )

  return strongestRole(below.map(({ roleKey }) => roleKey)) ? null : undefined
}
