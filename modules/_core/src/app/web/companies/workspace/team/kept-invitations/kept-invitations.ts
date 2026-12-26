import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'

// An invitation as the list draws it, before the API sends it among the others.
export function rowOf({
  id,
  altKey,
  email,
  accesses,
  expiresAt,
  invitedBy,
}: Invitation): MemberRow {
  const [access = null] = accesses

  return {
    id,
    type: 'invitation',
    userId: null,
    name: null,
    email,
    avatarKey: null,
    status: 'invited',
    access,
    accesses: accesses.length,
    invitation: { altKey, expiresAt, invitedBy },
  }
}

// The page with the rows it does not bring: one more of those just made, first.
export function withKept(items: MemberRow[], added: MemberRow[]): MemberRow[] {
  const brought = new Set(items.map(({ id }) => id))
  const missing = added.filter(({ id }) => !brought.has(id))

  return missing.length === 0 ? items : [...missing, ...items]
}
