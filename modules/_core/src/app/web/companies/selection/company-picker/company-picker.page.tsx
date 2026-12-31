import { Link } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { CardList } from '@workampo/ui/content'
import { CardScreen } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useAccountSignOut } from '../../../_shared/account-menu/account-menu.account-sign-out.hook'
import { CardScreenAccount } from '../../../_shared/account-menu/account-menu.card-screen-account'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useLegalText } from '../../../_shared/legal-text'
import { CompanyRowLink } from '../../_shared/company-row-link'
import { useCompanyPicker } from './company-picker.hook'

export function CompanyPickerPage() {
  const { t, i18n } = useTranslation('companies')
  const signOut = useAccountSignOut()
  const legal = useLegalText()
  const { companies } = useCompanyPicker(i18n.language)
  useDocumentTitle(t('company_picker.title'))

  return (
    <CardScreen
      title={t('company_picker.title')}
      actions={<CardScreenAccount signOut={signOut} />}
      legal={legal}
    >
      <CardList>
        {companies?.map(({ role, ...company }) => {
          const address = `/c/${company.slug}`

          return (
            <li key={company.slug}>
              <CompanyRowLink
                company={company}
                // A role that did not arrive (a company half created) leaves only the address.
                subtitle={
                  role
                    ? t('company_picker.role_address', { role: t(`shell.roles.${role}`), address })
                    : address
                }
              />
            </li>
          )
        })}
      </CardList>
      <Link to="/companies/new" className={buttonClassName({ variant: 'ghost' })}>
        {t('company_picker.create_other')}
      </Link>
    </CardScreen>
  )
}
