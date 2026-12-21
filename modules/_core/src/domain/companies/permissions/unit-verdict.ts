import type { ActionCheck, MemberAccess } from './can'

// What a units route asks of the caller's access (#592, decision 3 of #74): the action on the unit itself, or on
// something inside it (create there, move there); and who sees what the route is about: every member (the unit,
// in the tree) or only those who hold the action there (its people and accesses).
export type UnitRequest = ActionCheck & {
  on: 'unit' | 'inside'
  seenBy: 'every-member' | 'holders'
}

// The answer of a units route: go ahead; 403, the caller sees it but their role cannot; 404, it lies outside the
// branches they see, as what does not exist.
export type UnitVerdict = 'allowed' | 'forbidden' | 'not_found'

export function unitVerdict(_access: MemberAccess, _request: UnitRequest): UnitVerdict {
  throw new Error('unitVerdict: not implemented yet (#592)')
}
