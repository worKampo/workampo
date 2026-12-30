import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { coreAuditEvents } from '#module'
import { callerScope, manageUnit } from '../../units/units.unit-scope.logic'
import { holdsValue } from '../../units/update-unit/update-unit.logic'

// Whether the record of a change offers «Deshacer»: its kind is undone from the history, nothing changed its datum later,
// its unit still holds what it left and whoever reads it can edit that datum now. The undo itself checks it all again.
export function canUndo({
  action,
  changes,
  permissions,
  isLast,
  unit,
}: {
  action: string
  changes: readonly { field: string; after?: unknown }[]
  permissions: MemberPermissions
  isLast: boolean
  // The unit it is about, as it is today; null for what is about something else.
  unit: { path: string; name: string | null; kind: string } | null
}): boolean {
  const { undo } = eventOf(action) ?? {}

  return (
    undo?.from === 'toast-and-history' &&
    isLast &&
    unit !== null &&
    changes.every((change) => holdsValue(unit, change)) &&
    callerScope(permissions).allows(manageUnit(unit.path))
  )
}

// An action no module declares any more has no event.
const eventOf = (action: string) =>
  Object.values(coreAuditEvents).find((event) => event.key === action)
