import { type ActionCheck, can, canInside, holdsAnywhere, type MemberPermissions } from '../can/can'

// What a units route asks of the caller's permissions (#592, decision 3 of #74): the action on the unit itself, or on
// something inside it (create there, move there); and who sees what the route is about: every member (the unit,
// in the tree) or only those who hold the action there (its people and accesses).
export type UnitRequest = ActionCheck & {
  on: 'unit' | 'inside'
  seenBy: 'every-member' | 'holders'
}

// The answer of a units route: go ahead; 403, the caller sees it but their role cannot; 404, it lies outside the
// branches they see, as what does not exist.
export type UnitVerdict = 'allowed' | 'forbidden' | 'not_found'

export function unitVerdict(permissions: MemberPermissions, request: UnitRequest): UnitVerdict {
  const allowed =
    request.on === 'inside' ? canInside(permissions, request) : can(permissions, request)
  if (allowed) return 'allowed'
  // What only the action's holders see lies, for a caller who holds it elsewhere, outside their branches.
  if (request.seenBy === 'holders' && holdsAnywhere(permissions, request.action)) return 'not_found'

  return 'forbidden'
}
