import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { can, type MemberAccess } from '#domain/companies/permissions/can/can'
import { pathOf } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { personSummaryRepo } from '../../_repo/members/person-summary.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

// Who a person of the company is, for their summary card: their roles and where, their status and their email. For
// whoever sees the people of the whole company, checked first, so nobody else learns who is in it. Someone who
// left, or is leaving, is the same 404 as someone who never was: nothing of an account outside the company is said.
export async function personSummary(
  env: GlobalDbEnv,
  { company, access, userId }: { company: Company; access: MemberAccess; userId: string },
) {
  const { tenantId, shardId } = company
  const view = { action: coreModule.actions['core.members.view'], unitPath: pathOf('', tenantId) }
  if (!can(access, view)) throw new CompaniesError('companies.forbidden')
  const { person, roles } = await (await personSummaryRepo(env, shardId)).read({ tenantId, userId })
  if (!person || person.status === 'leaving') throw new CompaniesError('companies.not_found')
  const { name, email, status } = person

  return {
    userId,
    name,
    email,
    status,
    // The whole company first, then by the name of the unit.
    roles: roles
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
