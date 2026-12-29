import type { Action, ActionScope } from '../../permissions/actions/actions'
import { roleGrants, type SystemRoles } from '../../permissions/can/can'
import type { Role } from '../strongest-role/strongest-role'

// How far a role takes an action, whoever holds it: everywhere (the owner, whose access is always the whole company),
// nowhere, or as far as the action's scope lets an access reach.
export type RoleReach = 'full' | 'none' | 'unit_and_inside' | 'inside_only' | 'company'

export type ActionReach = { action: string; reach: Record<Role, RoleReach> }

const REACH_OF_SCOPE: Record<ActionScope, RoleReach> = {
  company: 'company',
  'unit-and-inside': 'unit_and_inside',
  'inside-only': 'inside_only',
}

// What each system role can do, action by action, in the order the actions are declared (#408).
export function reachOfRoles(roles: SystemRoles, actions: readonly Action[]): ActionReach[] {
  return actions.map((action) => {
    const reachOf = (roleKey: Role) =>
      roleGrants(roles, { roleKey, actionKey: action.key }) ? REACH_OF_SCOPE[action.scope] : 'none'

    return {
      action: action.key,
      reach: {
        owner: 'full',
        admin: reachOf('admin'),
        member: reachOf('member'),
        viewer: reachOf('viewer'),
      },
    }
  })
}
