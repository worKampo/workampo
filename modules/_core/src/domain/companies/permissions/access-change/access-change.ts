import { coreModule } from '#module'
import type { COMPANIES_ERROR_CODES } from '../../errors'
import { isRootPath } from '../../units/unit-tree/unit-tree'
import type { Action } from '../actions/actions'
import { can, canInside, type MemberAccess } from '../can/can'
import type { MembershipStatus } from '../membership/membership'

// The rules of giving, changing and removing a member's access (#74), for #413 and #414 to use.

// The member an access change acts on: whether they are the owner, and their status in the shard.
export type AccessTarget = { memberId: string; isOwner: boolean; status: MembershipStatus }

type HeldAccess = { roleKey: string; unitPath: string }

export type AccessChange =
  | { kind: 'give'; target: AccessTarget; roleKey: string; unitPath: string }
  | { kind: 'change'; target: AccessTarget; access: HeldAccess; roleKey: string }
  | { kind: 'remove'; target: AccessTarget; access: HeldAccess }

export type Actor = { memberId: string; access: MemberAccess }

type AccessChangeRefusal = Extract<
  (typeof COMPANIES_ERROR_CODES)[number],
  | 'companies.access_own'
  | 'companies.access_owner'
  | 'companies.member_leaving'
  | 'companies.not_found'
  | 'companies.role_not_held'
>

export type AccessChangeVerdict = { ok: true } | { ok: false; code: AccessChangeRefusal }

const OWNER = 'owner'
const MANAGE_PEOPLE = coreModule.actions['core.members.invite']

const ACTIONS_BY_KEY: ReadonlyMap<string, Action> = new Map(
  Object.values(coreModule.actions).map((action) => [action.key, action]),
)

const refuse = (code: AccessChangeRefusal): AccessChangeVerdict => ({ ok: false, code })

// The unit the change happens on, and the role it leaves there, if any.
function placeOf(change: AccessChange): { unitPath: string; given: string | undefined } {
  switch (change.kind) {
    case 'give':
      return { unitPath: change.unitPath, given: change.roleKey }
    case 'change':
      return { unitPath: change.access.unitPath, given: change.roleKey }
    case 'remove':
      return { unitPath: change.access.unitPath, given: undefined }
  }
}

const touchesOwner = (change: AccessChange, given: string | undefined) =>
  change.target.isOwner ||
  given === OWNER ||
  (change.kind !== 'give' && change.access.roleKey === OWNER)

// Whether the actor can do each action of the role wherever an access with it on the unit would reach: a company
// action reaches nothing from below the root, an inside-only one only what the unit holds inside. An action with
// no known scope, or a role that is not a system role, is never held.
function holdsRole(actor: Actor, { roleKey, unitPath }: { roleKey: string; unitPath: string }) {
  const keys = actor.access.roles.get(roleKey)
  if (keys === undefined) return false
  return keys.every((key) => {
    const action = ACTIONS_BY_KEY.get(key)
    if (action === undefined) return false
    if (action.scope === 'company' && !isRootPath(unitPath)) return true
    if (action.scope === 'inside-only') return canInside(actor.access, { action, unitPath })
    return can(actor.access, { action, unitPath })
  })
}

// In this order: nobody is given or changed an access while leaving (#594: it would outlive the cleanup); nobody
// touches their own accesses; the owner's accesses are not touched and the owner role is
// never given; the unit must be one where the actor manages people, else it lies outside their branch (a 404, as
// if it did not exist, #103); and the role given must hold nothing the actor lacks there.
export function checkAccessChange(actor: Actor, change: AccessChange): AccessChangeVerdict {
  const { unitPath, given } = placeOf(change)

  // Giving or changing writes the main role in DB_GLOBAL before the shard, whose writes need the member active, so
  // a member not active is refused first and the two never disagree (#594). No flow suspends anyone yet.
  if (change.kind !== 'remove' && change.target.status === 'leaving')
    return refuse('companies.member_leaving')
  if (change.kind !== 'remove' && change.target.status === 'suspended')
    return refuse('companies.not_found')
  if (change.target.memberId === actor.memberId) return refuse('companies.access_own')
  if (touchesOwner(change, given)) return refuse('companies.access_owner')
  if (!can(actor.access, { action: MANAGE_PEOPLE, unitPath })) return refuse('companies.not_found')
  if (given !== undefined && !holdsRole(actor, { roleKey: given, unitPath })) {
    return refuse('companies.role_not_held')
  }
  return { ok: true }
}
