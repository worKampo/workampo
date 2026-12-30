import { isInside, isRootPath } from '../../units/unit-tree/unit-tree'
import type { Action, ActionScope } from '../actions/actions'
import type { MembershipStatus } from '../membership/membership'

// What an assignment reaches: today always a unit, by its path, and whether it is on. A tag (issue 82) would be
// one more kind.
type Reach = { kind: 'unit'; path: string; isActive: boolean }

export type Assignment = { roleKey: string; reach: Reach }

// The system roles and the action keys each grants, as DB_GLOBAL stores them. The owner has no entry: it holds
// every action by rule.
export type SystemRoles = ReadonlyMap<string, readonly string[]>

// All a member may do in a company, adding up their accesses, read on each request and never kept between them (#74).
export type MemberPermissions = {
  status: MembershipStatus
  assignments: readonly Assignment[]
  roles: SystemRoles
}

export type ActionCheck = { action: Action; unitPath: string }

const OWNER = 'owner'

// Whether a role grants an action. A key that is not a system role grants nothing.
export function roleGrants(
  roles: SystemRoles,
  { roleKey, actionKey }: { roleKey: string; actionKey: string },
): boolean {
  if (roleKey === OWNER) return true
  return roles.get(roleKey)?.includes(actionKey) ?? false
}

// The paths of the assignments that grant the action: only with an active membership and on active units.
function grantingPaths(permissions: MemberPermissions, action: Action): string[] {
  if (permissions.status !== 'active') return []
  return permissions.assignments
    .filter(
      ({ roleKey, reach }) =>
        reach.isActive && roleGrants(permissions.roles, { roleKey, actionKey: action.key }),
    )
    .map(({ reach }) => reach.path)
}

// Whether an assignment on `path` reaches `unitPath` for an action of that scope. A company action is granted by
// the root alone, whatever unit is asked.
function reaches(scope: ActionScope, { path, unitPath }: { path: string; unitPath: string }) {
  switch (scope) {
    case 'company':
      return isRootPath(path)
    case 'unit-and-inside':
      return path === unitPath || isInside(unitPath, path)
    case 'inside-only':
      return isInside(unitPath, path)
  }
}

// Whether the member may do the action on the unit: the union of what their assignments grant on it and above.
export function can(permissions: MemberPermissions, { action, unitPath }: ActionCheck): boolean {
  return grantingPaths(permissions, action).some((path) =>
    reaches(action.scope, { path, unitPath }),
  )
}

// Whether the member may do the action on something inside the unit, such as create a unit there: a grant on the
// unit or above, whatever the scope; a company action still only from the root.
export function canInside(
  permissions: MemberPermissions,
  { action, unitPath }: ActionCheck,
): boolean {
  const scope = action.scope === 'company' ? 'company' : 'unit-and-inside'
  return grantingPaths(permissions, action).some((path) => reaches(scope, { path, unitPath }))
}

// The tops of the branches where the member holds the action, none inside another: the paths of the assignments
// that grant it. For a `unit-and-inside` action a listing shows what lies on them and inside; for an
// `inside-only` one, only what lies inside, never the top itself. A company action holds only from the root.
export function branchesOf(permissions: MemberPermissions, action: Action): string[] {
  const paths = grantingPaths(permissions, action).filter(
    (path) => action.scope !== 'company' || isRootPath(path),
  )
  const tops = paths.filter((path) => !paths.some((other) => isInside(path, other)))
  return [...new Set(tops)]
}

// Whether the member holds the action on some unit: a record outside their branches is a 404 when they do, and a
// 403 when their role holds it nowhere (#103).
export function holdsAnywhere(permissions: MemberPermissions, action: Action): boolean {
  return branchesOf(permissions, action).length > 0
}
