import type { ReactNode } from 'react'
import type { StaffRole } from '#domain/access/staff'
import { RoleIcons } from '../../web/_shared/roles/role-badge/role-badge.role-icons'

// The app's crown and shield for the same two roles, and a headset for who helps. Decorative: the name is what is read.
export const StaffRoleIcons: Record<StaffRole, ReactNode> = {
  owner: RoleIcons.owner,
  admin: RoleIcons.admin,
  support: (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={12}
      height={12}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v5H5a1 1 0 0 1-1-1zM20 14h-3v5h2a1 1 0 0 0 1-1zM19 19c0 2-3 2.5-6 2.5" />
    </svg>
  ),
}
