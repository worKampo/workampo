import type { AuditConsequence } from '#domain/_shared/audit-entry/audit-entry'
import { strongestRole } from '#domain/companies/roles/strongest-role/strongest-role'
import type { Assignment } from '#domain/companies/units/unit-access/unit-access'
import type { memberAccessRepo } from '../_repo/member-access.d1.repo'

type MemberAccessRepo = Awaited<ReturnType<typeof memberAccessRepo>>

// An assignment of the company with its unit's path and the member who holds it.
export type Holder = Awaited<ReturnType<MemberAccessRepo['onUnits']>>[number]

// A person as the accesses show them: who they are and their role where the access comes from.
export type Person = {
  memberId: string
  userId: string
  name: string | null
  email: string
  code: string | null
  avatarKey: string | null
  role: string
}

const nameOf = (holder: { name: string | null; email: string }) => holder.name ?? holder.email

export const byName = (a: { name: string | null; email: string }, b: typeof a) =>
  nameOf(a).localeCompare(nameOf(b), 'es')

// Only the assignments that give an access: an active member on an active unit.
export function activeHolders(holders: readonly Holder[], activeUnitIds: ReadonlySet<string>) {
  return holders.filter((holder) => holder.status === 'active' && activeUnitIds.has(holder.unitId))
}

export function assignmentsOf(holders: readonly Holder[]): Assignment[] {
  return holders.map(({ memberId, roleKey, unitPath }) => ({ memberId, roleKey, unitPath }))
}

// The member's display name, or their email when they have none.
export function namesOf(holders: readonly Holder[]): Map<string, string> {
  return new Map(holders.map((holder) => [holder.memberId, nameOf(holder)]))
}

// The member, with the strongest of their roles among the holders that pass `on`. Undefined when none does.
export function personOf(
  holders: readonly Holder[],
  { memberId, on }: { memberId: string; on: (holder: Holder) => boolean },
): Person | undefined {
  const theirs = holders.filter((holder) => holder.memberId === memberId && on(holder))
  const [first] = theirs
  if (!first) return undefined
  const role = strongestRole(theirs.map(({ roleKey }) => roleKey)) ?? first.roleKey

  return {
    memberId,
    userId: first.userId,
    name: first.name,
    email: first.email,
    code: first.altKey,
    avatarKey: first.avatarKey,
    role,
  }
}

// Each member once, by name, with their role among the holders that pass `on`.
export function peopleOf(
  holders: readonly Holder[],
  { memberIds, on }: { memberIds: readonly string[]; on: (holder: Holder) => boolean },
): Person[] {
  return memberIds
    .map((memberId) => personOf(holders, { memberId, on }))
    .filter((person) => person !== undefined)
    .sort(byName)
}

// The same people as the history keeps them: their user id, with the role the change gives or takes away.
export function consequencesOf(
  holders: readonly Holder[],
  { people, effect }: { people: readonly Person[]; effect: AuditConsequence['effect'] },
): AuditConsequence[] {
  const userIds = new Map(holders.map((holder) => [holder.memberId, holder.userId]))

  return people.flatMap(({ memberId, role }) => {
    const userId = userIds.get(memberId)

    return userId === undefined ? [] : [{ userId, effect, roleKey: role }]
  })
}
