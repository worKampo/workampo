import { coreModule } from '#module'
import { isRootPath } from '../../units/unit-tree/unit-tree'
import type { Action } from '../actions/actions'
import { can, canInside, type MemberPermissions } from '../can/can'

const ACTIONS_BY_KEY: ReadonlyMap<string, Action> = new Map(
  Object.values(coreModule.actions).map((action) => [action.key, action]),
)

// Whether the member can do each action of the role wherever an access with it on the unit would reach: a company
// action reaches nothing from below the root, an inside-only one only what the unit holds inside. An action with
// no known scope, or a role that is not a system role, is never held.
export function holdsRole(
  permissions: MemberPermissions,
  { roleKey, unitPath }: { roleKey: string; unitPath: string },
): boolean {
  const keys = permissions.roles.get(roleKey)
  if (keys === undefined) return false
  return keys.every((key) => {
    const action = ACTIONS_BY_KEY.get(key)
    if (action === undefined) return false
    if (action.scope === 'company' && !isRootPath(unitPath)) return true
    if (action.scope === 'inside-only') return canInside(permissions, { action, unitPath })
    return can(permissions, { action, unitPath })
  })
}
