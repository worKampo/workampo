import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { holdsAnywhere, type MemberPermissions } from '#domain/companies/permissions/can/can'
import { mainAccess } from '#domain/companies/roles/main-access/main-access'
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
  const { tenantId, slug, name, altKey, shardId, version, memberId } = company
  // On the root it is the role of the whole company; a member whose accesses all lie below it enters with no role in
  // it (null). With no access on an active unit there is no context.
  // shortcut: until can() in PRD #71
  const accesses = await memberAccessRepo(env, shardId)
  const access = mainAccess(await accesses.ofMember({ tenantId, memberId }))
  if (!access) return undefined
  const role = access.unit === null ? access.role : null

  const profile = await (await companyProfileRepo(env, shardId)).find(tenantId)
  if (!profile) return undefined
  // Two rows in two databases, each with its version: `version` goes with the name, `configVersion` with the rest.
  const { version: configVersion, ...settings } = profile

  // Whether Equipo opens for them. The creator completed right now had no access yet when the request read it.
  const seesPeople =
    role === 'owner' || holdsAnywhere(permissions, coreModule.actions['core.members.view'])

  return { name, version, slug, altKey, role, access, ...settings, configVersion, seesPeople }
}
