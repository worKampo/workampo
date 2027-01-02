import { useStaffRole } from '#app/use-cases/access/staff-role.hook'
import type { SettingAudience } from '#domain/companies/platform-settings/platform-settings-list'

// Everyone of the team changes the exceptions; the general settings, all but Support. The API refuses it too.
export function useCanChange(setting: { for: SettingAudience }) {
  const role = useStaffRole()

  return setting.for !== 'all' || (role !== undefined && role !== 'support')
}
