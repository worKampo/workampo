import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { NO_ROLE } from '#domain/companies/members-list'
import { splitMatch } from '../../../../../_shared/layout/highlight/highlight'

// Whether a row still answers to the search and the filters, for one the list keeps after it is created or renewed: what
// the API would say of it. A row carries only the strongest access of a person: `accesses` are all of them, when known.
export const roleOf = ({ access }: MemberRow): string => access?.roleKey ?? NO_ROLE

export const textOf = ({ name, email }: MemberRow): string => [name, email].join(' ')

// In the unit or in one inside it.
export function isInUnit(
  { access }: Pick<MemberRow, 'access'>,
  { units, unitId }: { units: UnitRow[]; unitId: string },
): boolean {
  const byId = new Map(units.map((unit) => [unit.id, unit]))
  for (let id = access?.unit.id ?? null; id !== null; id = byId.get(id)?.parentId ?? null)
    if (id === unitId) return true

  return false
}

export function matchesRow(
  row: MemberRow,
  {
    units,
    q,
    f,
    accesses = [row.access],
  }: {
    units: UnitRow[]
    q: string
    f: Record<string, string[]>
    accesses?: MemberRow['access'][]
  },
): boolean {
  const { role = [], state = [], unit = [] } = f

  return (
    (q.trim() === '' || splitMatch(textOf(row), q) !== null) &&
    (role.length === 0 || role.includes(roleOf(row))) &&
    (state.length === 0 || state.includes(row.status)) &&
    (unit.length === 0 ||
      unit.some((unitId) => accesses.some((access) => isInUnit({ access }, { units, unitId }))))
  )
}
