import { isInside } from './unit-tree'

// The action that creates, renames and moves units, declared here until the module's actions exist.
export const MANAGE_UNITS = 'core.units.manage'

export type UnitAssignment = { roleKey: string; unitPath: string }

const MANAGING_ROLES: readonly string[] = ['owner', 'admin']

// The paths where the caller's assignments (on active units only, as the caller passes them) let them manage.
const managedPaths = (assignments: readonly UnitAssignment[]) =>
  assignments.filter((row) => MANAGING_ROLES.includes(row.roleKey)).map((row) => row.unitPath)

// Rename or move the unit: an owner or admin assignment strictly above it. So nobody manages their own unit,
// and nobody the root.
export function canManage(assignments: readonly UnitAssignment[], unitPath: string): boolean {
  return managedPaths(assignments).some((path) => isInside(unitPath, path))
}

// Create inside the unit and see its accesses: an owner or admin assignment on it or above it.
export function canManageInside(assignments: readonly UnitAssignment[], unitPath: string): boolean {
  return managedPaths(assignments).some((path) => path === unitPath || isInside(unitPath, path))
}
