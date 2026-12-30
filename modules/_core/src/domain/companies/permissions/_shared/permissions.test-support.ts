// Ticket #74: the fixtures of the permission rules' tests: «Northwind Logistics» as paths, the core actions and
// the system roles written out from decision 1, and builders of a member's permissions.
import type { Action } from '../actions/actions'
import type { Assignment, MemberPermissions, SystemRoles } from '../can/can'
import type { MembershipStatus } from '../membership/membership'

// «Northwind Logistics» as paths: Sede Norte (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and
// Finanzas. `S` is a sibling whose id is a prefix of Sede Norte's, so a prefix match would read it as inside.
export const ROOT = 'r/'
export const SEDE_NORTE = 'r/sn/'
export const ALMACEN_NORTE = 'r/sn/an/'
export const OFICINA_NORTE = 'r/sn/on/'
export const SEDE_SUR = 'r/ss/'
export const ALMACEN_SUR = 'r/ss/as/'
export const FINANZAS = 'r/fi/'
export const S = 'r/s/'

// The eight core actions of decision 1, with their scope, written out here and not read from the code.
export const ACTIONS = {
  membersView: { key: 'core.members.view', scope: 'unit-and-inside' },
  membersInvite: { key: 'core.members.invite', scope: 'unit-and-inside' },
  membersRemove: { key: 'core.members.remove', scope: 'unit-and-inside' },
  unitsManage: { key: 'core.units.manage', scope: 'inside-only' },
  companyEdit: { key: 'core.company.edit', scope: 'company' },
  historyView: { key: 'core.history.view', scope: 'company' },
  companyTransfer: { key: 'core.company.transfer', scope: 'company' },
  companyDelete: { key: 'core.company.delete', scope: 'company' },
} as const satisfies Record<string, Action>

export const ALL_ACTIONS: readonly Action[] = Object.values(ACTIONS)

// The system roles as role_permissions holds them (decision 1): the administrator's six actions, nothing for
// the member and the viewer, and no row for the owner, who holds everything by a rule in code.
export const SYSTEM_ROLES: SystemRoles = new Map([
  [
    'admin',
    [
      'core.members.view',
      'core.members.invite',
      'core.members.remove',
      'core.units.manage',
      'core.company.edit',
      'core.history.view',
    ],
  ],
  ['member', []],
  ['viewer', []],
])

// An assignment on an active unit, and one on a unit that is off.
export const on = (roleKey: string, path: string): Assignment => ({
  roleKey,
  reach: { kind: 'unit', path, isActive: true },
})

export const off = (roleKey: string, path: string): Assignment => ({
  roleKey,
  reach: { kind: 'unit', path, isActive: false },
})

export const permissionsOf = (
  assignments: readonly Assignment[],
  {
    status = 'active',
    roles = SYSTEM_ROLES,
  }: { status?: MembershipStatus; roles?: SystemRoles } = {},
): MemberPermissions => ({ status, assignments, roles })

// A member an access change or a removal acts on: whether they are the owner, and their status in the shard
// (#594: giving or changing an access of someone leaving is refused).
export const targetOf = (
  memberId: string,
  { isOwner = false, status = 'active' }: { isOwner?: boolean; status?: MembershipStatus } = {},
) => ({ memberId, isOwner, status })
