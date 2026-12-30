// A member of the company has access while one of their accesses lies on a unit that is on; with none,
// the company opens nothing for them.
export function hasAccess(accesses: readonly { reach: { isActive: boolean } }[]): boolean {
  return accesses.some((access) => access.reach.isActive)
}
