import type { StaffRole } from '#domain/access/staff'
import { useMe } from './me.hook'

// The role in the team of whoever is in the backoffice: only its API says one with me.
export function useStaffRole(): StaffRole | undefined {
  const { data: me } = useMe()

  return me && 'role' in me ? (me.role as StaffRole) : undefined
}
