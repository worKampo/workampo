import { coreModule } from '#module'
import type { COMPANIES_ERROR_CODES } from '../../errors'
import { pathIds, pathOf } from '../../units/unit-tree/unit-tree'
import type { Actor } from '../access-change/access-change'
import { can } from '../can/can'

// Who may remove a person from the company (#594), for removeMember and #414 to use: the same rules as removing
// each of their accesses (E13–E15), with the action of removing people.

export type MemberRemovalTarget = {
  memberId: string
  isOwner: boolean
  // The path of the unit of every access the person holds.
  accessPaths: readonly string[]
}

type MemberRemovalRefusal = Extract<
  (typeof COMPANIES_ERROR_CODES)[number],
  'companies.access_own' | 'companies.access_owner' | 'companies.not_found'
>

export type MemberRemovalVerdict = { ok: true } | { ok: false; code: MemberRemovalRefusal }

const REMOVE_PEOPLE = coreModule.actions['core.members.remove']

const refuse = (code: MemberRemovalRefusal): MemberRemovalVerdict => ({ ok: false, code })

// The company's root, read from the actor's own accesses: every unit's path starts with it. None without accesses.
function rootOf(actor: Actor): string[] {
  const [first] = actor.permissions.accesses
  const rootId = first && pathIds(first.reach.path)[0]
  return rootId === undefined ? [] : [pathOf('', rootId)]
}

// Leaving a company oneself (#768): anyone does, with whatever role and accesses, or none; the owner passes the
// ownership first.
export const checkMemberLeaving = ({ isOwner }: { isOwner: boolean }): MemberRemovalVerdict =>
  isOwner ? refuse('companies.access_owner') : { ok: true }

// In this order: nobody removes themselves; the owner is never removed (ownership passes first); and the actor
// must be able to remove people on the unit of every access the person holds, else the person lies outside their
// branch (a 404, #103). A person with no access at all is seen only from the root, so only from there.
export function checkMemberRemoval(
  actor: Actor,
  target: MemberRemovalTarget,
): MemberRemovalVerdict {
  if (target.memberId === actor.memberId) return refuse('companies.access_own')
  if (target.isOwner) return refuse('companies.access_owner')
  const paths = target.accessPaths.length > 0 ? target.accessPaths : rootOf(actor)
  const reachesAll =
    paths.length > 0 &&
    paths.every((unitPath) => can(actor.permissions, { action: REMOVE_PEOPLE, unitPath }))
  return reachesAll ? { ok: true } : refuse('companies.not_found')
}
