export const ROLES_BY_STRENGTH = ['owner', 'admin', 'member', 'viewer'] as const

export type Role = (typeof ROLES_BY_STRENGTH)[number]

// The strongest of a member's roles on one unit. Keys that are not roles count for nothing, and no role
// gives none, never a default.
export function strongestRole(roleKeys: readonly string[]): Role | undefined {
  return ROLES_BY_STRENGTH.find((role) => roleKeys.includes(role))
}
