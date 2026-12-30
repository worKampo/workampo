import { coreModule } from '#module'
import type { COMPANIES_ERROR_CODES } from '../../errors'
import { can, type MemberPermissions } from '../../permissions/can/can'
import { holdsRole } from '../../permissions/holds-role/holds-role'

// The roles an invitation can give: never the owner's.
export const INVITATION_ROLES = ['admin', 'member', 'viewer'] as const

export type InvitationRole = (typeof INVITATION_ROLES)[number]

type InvitationAccessRefusal = Extract<
  (typeof COMPANIES_ERROR_CODES)[number],
  'companies.not_found' | 'companies.role_not_held'
>

const INVITE = coreModule.actions['core.members.invite']

const isInvitationRole = (roleKey: string): roleKey is InvitationRole =>
  INVITATION_ROLES.some((role) => role === roleKey)

// Whether the member may invite someone to the unit with the role, and so renew or cancel that invitation: a unit
// where they do not manage people is outside their branch, as if it did not exist (#103), and the role must hold
// nothing they lack there.
export function checkInvitationAccess(
  permissions: MemberPermissions,
  { roleKey, unitPath }: { roleKey: string; unitPath: string },
): { ok: true; roleKey: InvitationRole } | { ok: false; code: InvitationAccessRefusal } {
  if (!can(permissions, { action: INVITE, unitPath }))
    return { ok: false, code: 'companies.not_found' }
  if (!isInvitationRole(roleKey) || !holdsRole(permissions, { roleKey, unitPath }))
    return { ok: false, code: 'companies.role_not_held' }

  return { ok: true, roleKey }
}
