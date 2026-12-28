import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { strongestFirst } from '../record/access-notes/access-notes'

// An invitation as the list draws it, with its strongest access, before the API sends it among the others.
export function rowOf(
  { id, altKey, email, accesses, expiresAt, invitedBy }: Invitation,
  units: UnitRow[],
): MemberRow {
  const [access = null] = strongestFirst(units, accesses)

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
    hasAccessOutside: false,
    invitation: { altKey, expiresAt, invitedBy },
  }
}

// A row that was changed, and the place it had.
export type Stay = { row: MemberRow; at: number }

// The page with the changed rows where they were, even if the API now sends them elsewhere or no longer does. What it
// sends of one is newer than what was kept.
export function withStays(items: MemberRow[], stays: Stay[]): MemberRow[] {
  if (stays.length === 0) return items
  const sent = new Map(items.map((row) => [row.id, row]))
  const staying = new Set(stays.map(({ row }) => row.id))
  const rest = items.filter(({ id }) => !staying.has(id))
  for (const { row, at } of stays.toSorted((a, b) => a.at - b.at))
    rest.splice(at, 0, sent.get(row.id) ?? row)

  return rest
}

// The page with the rows it does not bring: one more of those just made, first.
export function withKept(items: MemberRow[], added: MemberRow[]): MemberRow[] {
  const brought = new Set(items.map(({ id }) => id))
  const missing = added.filter(({ id }) => !brought.has(id))

  return missing.length === 0 ? items : [...missing, ...items]
}
