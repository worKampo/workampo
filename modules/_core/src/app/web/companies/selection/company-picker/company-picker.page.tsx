import { Link } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { Avatar, CardList, ListRowLink } from '@workampo/ui/content'
import { CardScreen } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useAccountSignOut } from '../../../_shared/account-menu/account-menu.account-sign-out.hook'
import { CardScreenAccount } from '../../../_shared/account-menu/account-menu.card-screen-account'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useLegalText } from '../../../_shared/legal-text'
import { RouterListRowLink } from '../../../_shared/router/_shared/router-list-row-link'
import { inAppPath } from '../../../_shared/router/in-app-path/in-app-path'
import { useCompanyPicker } from './company-picker.hook'

type Role = 'owner' | 'admin' | 'member' | 'viewer'

export function CompanyPickerPage() {
  const { t, i18n } = useTranslation('companies')
  const signOut = useAccountSignOut()
  const legal = useLegalText()
  const { companies } = useCompanyPicker(i18n.language)
  useDocumentTitle(t('company_picker.title'))

  // Names go through JSX only: React escapes them, so markup stays text.
  return (
    <CardScreen
      title={t('company_picker.title')}
      actions={<CardScreenAccount signOut={signOut} />}
      legal={legal}
    >
      <CardList>
        {companies?.map((company) => (
          <li key={company.slug}>
            <CompanyLink company={company} />
          </li>
        ))}
      </CardList>
      <Link to="/companies/new" className={buttonClassName({ variant: 'ghost' })}>
        {t('company_picker.create_other')}
      </Link>
    </CardScreen>
  )
}

// A company on another origin (its subdomain) is a full navigation; the router shows only ours,
// where the url is the workspace route of the slug.
function CompanyLink({
  company,
}: {
  company: { name: string; slug: string; url: string; role: Role | null }
}) {
  const { t } = useTranslation('companies')
  const address = `/c/${company.slug}`
  const row = {
    leading: <Avatar kind="company" name={company.name} />,
    title: company.name,
    // A role that did not arrive (a company half created) leaves only the address.
    subtitle: company.role
      ? t('company_picker.role_address', { role: t(`shell.roles.${company.role}`), address })
      : address,
  }

  return inAppPath(company.url) ? (
    <RouterListRowLink to="/c/$slug" params={{ slug: company.slug }} {...row} />
  ) : (
    <ListRowLink href={company.url} {...row} />
  )
}
