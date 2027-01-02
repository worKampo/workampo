import { StatusLine } from '@workampo/ui/content'
import { Page } from '@workampo/ui/layout'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useStaffRole } from '#app/use-cases/access/staff-role.hook'
import { usePendingRequests } from '#app/use-cases/companies/backoffice/platform-settings/pending-requests/pending-requests.hook'
import { useDocumentTitle } from '../../../../web/_shared/document-title/document-title'
import { firstName } from '../../../../web/_shared/first-name/first-name'
import { Badge } from '../../../../web/_shared/layout/_shared/badge'
import { longDay } from '../../../../web/_shared/short-date/short-date'
import { StaffRoleIcons } from '../../../_shared/staff-role-icons'
import { HomeToDo } from './home.to-do'

// Greets as every home (docs/design/patterns.md, "Home"): the day, the person, their role and what is left to do, which
// says nothing when it could not be read.
export function HomePage() {
  const { t, i18n } = useTranslation(['companies', 'backoffice'])
  const { data: me } = useMe()
  const role = useStaffRole()
  const { data: pending } = usePendingRequests()
  const toDo = useRef<HTMLUListElement>(null)
  const left = pending && pending.companies.count + pending.people.count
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
        <>
          {role && (
            <Badge icon={StaffRoleIcons[role]}>
              {t('backoffice:home.role', { role: t(`backoffice:roles.${role}`) })}
            </Badge>
          )}
          {left === 0 && (
            <StatusLine tone="positive">{t('backoffice:home.nothing_left')}</StatusLine>
          )}
          {left !== undefined && left > 0 && (
            <StatusLine tone="info" onPress={() => toDo.current?.querySelector('a')?.focus()}>
              {t('backoffice:home.left', { count: left })}
            </StatusLine>
          )}
        </>
      }
    >
      {pending && left ? <HomeToDo pending={pending} ref={toDo} /> : null}
    </Page>
  )
}
