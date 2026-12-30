import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isInvitationExpired } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { branchesOf, can, type MemberPermissions } from '#domain/companies/permissions/can/can'
import { seesPerson } from '#domain/companies/permissions/sees-person/sees-person'
import { isRootPath } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { personSummaryRepo } from '../../_repo/members/person-summary.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

// Who a person of the company is, for their summary card and their record in Equipo: their roles and where, their
// status, their email, when they joined and who invited them, if the caller sees that person too. Whoever may see people
// only in some branches gets the roles they have there and, of the others, only whether there is any; someone with none there
// is the same 404 as someone who left, is leaving or never was: not even that they are in the company is said.
export async function personSummary(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    userId,
  }: { company: Company; permissions: MemberPermissions; userId: string },
) {
  const { tenantId, shardId } = company
  const action = coreModule.actions['core.members.view']
  const branches = branchesOf(permissions, action)
  if (branches.length === 0) throw new CompaniesError('companies.forbidden')
  const {
    person,
    roles: held,
    inviter,
    openInvitations,
  } = await (await personSummaryRepo(env, shardId)).read({ tenantId, userId })
  if (!person || person.status === 'leaving' || !seesPerson(permissions, held))
    throw new CompaniesError('companies.not_found')
  const everyone = branches.some(isRootPath)
  const sees = (unitPath: string) => can(permissions, { action, unitPath })
  const roles = held.filter(({ isUnitActive }) => isUnitActive)
  const seen = roles.filter(({ unitPath }) => sees(unitPath))
  const { name, email, status, createdAt } = person
  const seesInviter = everyone || inviter?.unitPaths.some(sees)
  const now = new Date()

  return {
    userId,
    name,
    email,
    status,
    joinedAt: createdAt,
    invitedBy: inviter && seesInviter ? { userId: inviter.userId, name: inviter.name } : null,
    // Whether a single access lets them in, also counting those the caller does not see: that one is not removed (#413).
    hasOneAccess: roles.length === 1,
    // Whether removing them from the company is beyond the caller (checkMemberRemoval, #414), so also with a unit turned
    // off. Only that there is one: never how many, where or with which role.
    hasAccessOutside: held.some(
      ({ unitPath }) =>
        !can(permissions, { action: coreModule.actions['core.members.remove'], unitPath }),
    ),
    // The open invitations they sent that the caller sees in Equipo: they stay valid without them (#414).
    pendingInvitations: openInvitations.filter(
      ({ expiresAt, unitPaths }) =>
        !isInvitationExpired(expiresAt, now) && (everyone || unitPaths.some(sees)),
    ).length,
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
