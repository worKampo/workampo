import { isInvitationExpired } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { branchesOf, can, type MemberAccess } from '#domain/companies/permissions/can/can'
import { isRootPath } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import type { StoredInvitations } from '../../_repo/invitations/invitation.d1.repo'
import type { CompanyVariables } from '../../require-member.middleware'
import { invitationLink } from './invitation-link.logic'

const VIEW = coreModule.actions['core.members.view']

export type InvitationReader = {
  company: CompanyVariables['company']
  access: MemberAccess
  publicBaseUrl: string
}

// The invitations as the caller may see them: with the accesses on their branches, and who invited only when that person
// is there too. One with none of those accesses is left out, unless the caller sees the whole company.
export function invitationViews(
  { rows, accesses, inviters }: StoredInvitations,
  { company, access, publicBaseUrl }: InvitationReader,
) {
  const everyone = branchesOf(access, VIEW).some(isRootPath)
  const sees = (path: string | null) =>
    path !== null && can(access, { action: VIEW, unitPath: path })
  const now = new Date()

  return rows.flatMap(
    ({ id, altKey, email, token, status, invitedByUserId, expiresAt, createdAt }) => {
      const seen = accesses.filter(
        ({ invitationId, unitPath, unitIsActive }) =>
          invitationId === id && unitIsActive && sees(unitPath),
      )
      if (seen.length === 0 && !everyone) return []
      const inviter = inviters.find(
        ({ userId, unitPath }) => userId === invitedByUserId && (everyone || sees(unitPath)),
      )
      const isOpen = status === 'pending' && !isInvitationExpired(expiresAt, now)

      return [
        {
          id,
          altKey,
          email,
          link: isOpen && token !== null ? invitationLink(publicBaseUrl, token) : null,
          expiresAt,
          createdAt,
          invitedBy: inviter ? { userId: inviter.userId, name: inviter.name } : null,
          accesses: seen.map(({ roleKey, unitId, unitName }) => {
            const isRoot = unitId === company.tenantId

            return { roleKey, unit: { id: unitId, name: isRoot ? company.name : unitName, isRoot } }
          }),
        },
      ]
    },
  )
}
