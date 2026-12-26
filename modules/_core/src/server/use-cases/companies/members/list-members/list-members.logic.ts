import type { ListQuery } from '@workampo/protocol/list-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { branchesOf, type MemberAccess } from '#domain/companies/permissions/can/can'
import { isRootPath } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { membersListRepo } from '../../_repo/members/members-list.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

// The people of the company as the caller may see them: with the accesses inside the caller's branches and nothing of
// the others, not even that they exist. Whoever sees the whole company sees also who has no active access.
export async function listMembers(
  env: GlobalDbEnv,
  { company, access, query }: { company: Company; access: MemberAccess; query: ListQuery },
) {
  const { tenantId, shardId } = company
  const branches = branchesOf(access, coreModule.actions['core.members.view'])
  if (branches.length === 0) throw new CompaniesError('companies.forbidden')
  const everyone = branches.some(isRootPath)
  const { rows, total, byRole } = await (await membersListRepo(env, shardId)).page({
    tenantId,
    branches,
    everyone,
    query,
  })

  return {
    members: rows.map(({ roleKey, unitId, unitName, held, ...person }) => {
      const isRoot = unitId === tenantId
      const unit = { id: unitId, name: isRoot ? company.name : unitName, isRoot }

      return { ...person, access: roleKey === null ? null : { roleKey, unit }, accesses: held ?? 0 }
    }),
    total,
    byRole,
  }
}
