import { Page } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useStaffRole } from '#app/use-cases/access/staff-role.hook'
import { useDocumentTitle } from '../../../../web/_shared/document-title/document-title'
import { firstName } from '../../../../web/_shared/first-name/first-name'
import { Badge } from '../../../../web/_shared/layout/_shared/badge'
import { longDay } from '../../../../web/_shared/short-date/short-date'
import { StaffRoleIcons } from '../../../_shared/staff-role-icons'

// Greets as every home (docs/design/patterns.md, "Home"): the day, the person and their role.
export function HomePage() {
  const { t, i18n } = useTranslation(['companies', 'backoffice'])
  const { data: me } = useMe()
  const role = useStaffRole()
  useDocumentTitle(t('shell.home'))

  return (
    <Page
      over={longDay(new Date(), i18n.language)}
      title={
        me?.name
          ? t('company_home.greeting', { name: firstName({ name: me.name, email: me.email }) })
          : t('company_home.greeting_no_name')
      }
      under={
        role && (
          <Badge icon={StaffRoleIcons[role]}>
            {t('backoffice:home.role', { role: t(`backoffice:roles.${role}`) })}
          </Badge>
        )
      }
    >
      {null}
    </Page>
  )
}
