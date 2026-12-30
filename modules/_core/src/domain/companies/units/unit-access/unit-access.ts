import { isInside, isRootPath } from '../unit-tree/unit-tree'

// An access of the company, on an active unit (the caller passes only those). It reaches its unit
// and everything inside it.
export type MemberAccess = { memberId: string; roleKey: string; unitPath: string }

export type UnitAccess = { here: string[]; above: { memberId: string; viaPath: string }[] }

const ADMIN_ROLES: readonly string[] = ['owner', 'admin']

const unique = (ids: Iterable<string>) => [...new Set(ids)]

const isOnOrAbove = (access: MemberAccess, unitPath: string) =>
  access.unitPath === unitPath || isInside(unitPath, access.unitPath)

const heldOn = (unitPath: string, accesses: readonly MemberAccess[]) =>
  unique(accesses.filter((row) => row.unitPath === unitPath).map((row) => row.memberId))

// Who reaches the unit through a unit at or above `parentPath`.
const reachingFrom = (parentPath: string, accesses: readonly MemberAccess[]) =>
  new Set(accesses.filter((row) => isOnOrAbove(row, parentPath)).map((row) => row.memberId))

// `here`: those with an access on the unit itself. `above`: those with one on a unit above it, the root included,
// once each and through the highest such unit, the widest of their accesses.
export function accessOf(unitPath: string, accesses: readonly MemberAccess[]): UnitAccess {
  const via = new Map<string, string>()
  for (const row of accesses) {
    if (!isInside(unitPath, row.unitPath)) continue
    const known = via.get(row.memberId)
    if (known === undefined || isInside(known, row.unitPath)) via.set(row.memberId, row.unitPath)
  }
  return {
    here: heldOn(unitPath, accesses),
    above: [...via].map(([memberId, viaPath]) => ({ memberId, viaPath })),
  }
}

// The unit's administrators: owners and admins on it or above it, those of the whole company (the root) left
// out.
export function adminsOf(unitPath: string, accesses: readonly MemberAccess[]): string[] {
  return unique(
    accesses
      .filter(
        (row) =>
          ADMIN_ROLES.includes(row.roleKey) &&
          !isRootPath(row.unitPath) &&
          isOnOrAbove(row, unitPath),
      )
      .map((row) => row.memberId),
  )
}

// The people with an access on the unit itself, each once.
export function peopleCount(unitPath: string, accesses: readonly MemberAccess[]): number {
  return heldOn(unitPath, accesses).length
}

// Who stops reaching the unit, and who starts, when it moves under `newParentPath`. Those with an access on
// the unit itself keep it, and the root's accesses reach both places, so they never change.
export function moveDiff(
  move: { unitPath: string; newParentPath: string },
  accesses: readonly MemberAccess[],
): { loses: string[]; gains: string[] } {
  const here = new Set(heldOn(move.unitPath, accesses))
  const before = new Set(
    accesses.filter((row) => isInside(move.unitPath, row.unitPath)).map((row) => row.memberId),
  )
  const after = reachingFrom(move.newParentPath, accesses)
  return {
    loses: [...before].filter((id) => !after.has(id) && !here.has(id)),
    gains: [...after].filter((id) => !before.has(id) && !here.has(id)),
  }
}

const isOnOrInside = (path: string, branchPath: string) =>
  path === branchPath || isInside(path, branchPath)

// What deactivating the unit turns off: itself and the active units inside it (`unitIds`, by id, so moving an
// untouched branch changes nothing), and the people
// (`memberIds`) whose every access, among `accesses` (those on active units), lies inside the branch, so
// they are left with none. Each person once, however many roles they hold.
// biome-ignore lint/complexity/useMaxParams: the unit, the tree and the accesses are three things read in that order.
export function deactivationEffect(
  unitPath: string,
  units: readonly { id: string; path: string; isActive: boolean }[],
  accesses: readonly MemberAccess[],
): { unitIds: string[]; memberIds: string[] } {
  const inside = new Set<string>()
  const outside = new Set<string>()
  for (const row of accesses)
    (isOnOrInside(row.unitPath, unitPath) ? inside : outside).add(row.memberId)

  return {
    unitIds: units
      .filter((unit) => unit.isActive && isOnOrInside(unit.path, unitPath))
      .map((unit) => unit.id),
    memberIds: [...inside].filter((memberId) => !outside.has(memberId)),
  }
}
