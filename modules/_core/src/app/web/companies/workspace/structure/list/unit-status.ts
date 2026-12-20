import type { UnitRow } from '#app/use-cases/companies/units/units.types'

export type UnitStatus = 'off' | 'noAdmin'

// The states a unit's row shows as badges, in one place: a deactivated unit gives no access (plain), an active one
// with no administrator, in it or above it, is amber. The company's own row has none, and a caller who sees no
// accesses (no `hasAdmin`) gets no «no administrator».
export function unitStatus(row: UnitRow): UnitStatus | null {
  if (row.isRoot) return null
  if (!row.isActive) return 'off'

  return row.hasAdmin === false ? 'noAdmin' : null
}
