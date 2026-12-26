import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { branchesOf, can, type MemberAccess } from '#domain/companies/permissions/can/can'
import { isRootPath } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { personSummaryRepo } from '../../_repo/members/person-summary.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

// Who a person of the company is, for their summary card and their record in Equipo: their roles and where, their
// status, their email and when they joined. Whoever may see people only in some branches gets the roles they have there
// and nothing of the others; someone with none there is the same 404 as someone who left, is leaving or never was: not
// even that they are in the company is said.
export async function personSummary(
  env: GlobalDbEnv,
  { company, access, userId }: { company: Company; access: MemberAccess; userId: string },
) {
  const { tenantId, shardId } = company
  const action = coreModule.actions['core.members.view']
  const branches = branchesOf(access, action)
  if (branches.length === 0) throw new CompaniesError('companies.forbidden')
  const { person, roles } = await (await personSummaryRepo(env, shardId)).read({ tenantId, userId })
  if (!person || person.status === 'leaving') throw new CompaniesError('companies.not_found')
  const seen = roles.filter(({ unitPath }) => can(access, { action, unitPath }))
  if (seen.length === 0 && !branches.some(isRootPath))
    throw new CompaniesError('companies.not_found')
  const { name, email, status, createdAt } = person

  return {
    userId,
    name,
    email,
    status,
    joinedAt: createdAt,
    // The whole company first, then by the name of the unit.
    roles: seen
      .map(({ roleKey, unitId, unitName }) => {
        const isRoot = unitId === tenantId

        return { roleKey, unit: { id: unitId, name: isRoot ? company.name : unitName, isRoot } }
      })
      .sort(
        (a, b) =>
          Number(b.unit.isRoot) - Number(a.unit.isRoot) ||
          (a.unit.name ?? '').localeCompare(b.unit.name ?? '', 'es'),
      ),
  }
}
