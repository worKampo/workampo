import { MEMBER_ROLES } from '#domain/companies/members-list'
import { strongestRole } from '#domain/companies/roles/strongest-role/strongest-role'
import { type PlacedUnit, unitsAbove } from '../../_shared/unit-path/unit-path'

export type Access = {
  roleKey: string
  unit: { id: string; name: string | null; isRoot: boolean }
}

export type AccessNote =
  | { kind: 'owner' }
  | { kind: 'in_company' }
  // Another access of the same person, in a unit above, already gives the same or more.
  | { kind: 'covered'; by: Access }
  // `count` active units inside it.
  | { kind: 'inside'; count: number }

const RANK: readonly string[] = MEMBER_ROLES

// The strongest first and, with the same role, the nearest to the company: the first is the one the list shows.
export function strongestFirst(units: readonly PlacedUnit[], accesses: readonly Access[]) {
  const depthOf = ({ unit }: Access) => unitsAbove(units, unit.id).length

  return accesses.toSorted(
    (a, b) => RANK.indexOf(a.roleKey) - RANK.indexOf(b.roleKey) || depthOf(a) - depthOf(b),
  )
}

// What an access means beside the others of the same person.
export function accessNote(
  units: readonly PlacedUnit[],
  { access, all }: { access: Access; all: readonly Access[] },
): AccessNote {
  if (access.roleKey === 'owner') return { kind: 'owner' }
  const over = unitsAbove(units, access.unit.id).map(({ id }) => id)
  const by = all.find(
    (other) =>
      over.includes(other.unit.id) &&
      strongestRole([other.roleKey, access.roleKey]) === other.roleKey,
  )
  if (by) return { kind: 'covered', by }
  if (access.unit.isRoot) return { kind: 'in_company' }
  const inside = units.filter(
    ({ id, isActive }) =>
      isActive && unitsAbove(units, id).some((unit) => unit.id === access.unit.id),
  )

  return { kind: 'inside', count: inside.length }
}
