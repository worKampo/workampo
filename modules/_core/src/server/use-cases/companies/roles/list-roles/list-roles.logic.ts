import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { type ActionReach, reachOfRoles } from '#domain/companies/roles/role-reach/role-reach'
import { coreModule } from '#module'

// What each system role can do, for anyone of the company: it explains the roles, never who holds each one. The
// roles are the ones the request already read to decide its own permissions.
export function listRoles({ roles }: MemberPermissions): { items: ActionReach[] } {
  return { items: reachOfRoles(roles, Object.values(coreModule.actions)) }
}
