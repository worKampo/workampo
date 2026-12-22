// A member of the company has access while one of their assignments lies on a unit that is on; with none,
// the company opens nothing for them.
export function hasAccess(assignments: readonly { reach: { isActive: boolean } }[]): boolean {
  return assignments.some((assignment) => assignment.reach.isActive)
}
