// Ticket #74: the permission rules of the domain as their tests call them. The modules do not exist yet: each is
// loaded at run time, so the test files compile and only their `it.fails` tests fail until it does. The
// implementer turns each loader into a plain import of the real module and drops these copies of the types,
// keeping the shapes of `.work/plan.md`.

export type ActionScope = 'company' | 'unit-and-inside' | 'inside-only'
export type Action = { key: string; scope: ActionScope }
export type MembershipStatus = 'active' | 'suspended' | 'leaving'
export type Assignment = {
  roleKey: string
  reach: { kind: 'unit'; path: string; isActive: boolean }
}
export type SystemRoles = ReadonlyMap<string, readonly string[]>
export type MemberAccess = {
  status: MembershipStatus
  assignments: readonly Assignment[]
  roles: SystemRoles
}
type Check = { action: Action; unitPath: string }
type Verdict = { ok: true } | { ok: false; code: string }

type CanModule = {
  can: (access: MemberAccess, check: Check) => boolean
  canInside: (access: MemberAccess, check: Check) => boolean
  holdsAnywhere: (access: MemberAccess, action: Action) => boolean
  branchesOf: (access: MemberAccess, action: Action) => string[]
}

export type Target = { memberId: string; isOwner: boolean }
type HeldAccess = { roleKey: string; unitPath: string }
export type AccessChange =
  | { kind: 'give'; target: Target; roleKey: string; unitPath: string }
  | { kind: 'change'; target: Target; access: HeldAccess; roleKey: string }
  | { kind: 'remove'; target: Target; access: HeldAccess }
export type Actor = { memberId: string; access: MemberAccess }

type AccessChangeModule = {
  checkAccessChange: (actor: Actor, change: AccessChange) => Verdict
}

type MembershipModule = {
  rejoinCheck: (existing: MembershipStatus | undefined) => Verdict
}

async function load<T>(path: string): Promise<T> {
  const module: T = await import(/* @vite-ignore */ path)
  return module
}

export const loadCan = () => load<CanModule>('./can')
export const loadAccessChange = () => load<AccessChangeModule>('./access-change')
export const loadMembership = () => load<MembershipModule>('./membership')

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
  historyView: { key: 'core.history.view', scope: 'unit-and-inside' },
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

export const accessOf = (
  assignments: readonly Assignment[],
  {
    status = 'active',
    roles = SYSTEM_ROLES,
  }: { status?: MembershipStatus; roles?: SystemRoles } = {},
): MemberAccess => ({ status, assignments, roles })
