import { useTranslation } from 'react-i18next'
import { Badge } from '../../layout/_shared/badge'
import { RoleIcons } from './role-badge.role-icons'

// A role, grey, with its icon before the name: the icon is decorative, the name is read.
export function RoleBadge({ value }: { value: string }) {
  const { t } = useTranslation('companies')
  return <Badge icon={RoleIcons[value]}>{t(`shell.roles.${value}`, { defaultValue: value })}</Badge>
}
