import { Text } from '@workampo/ui/content'
import { CardScreen } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useAccountSignOut } from '../../../_shared/account-menu/account-menu.account-sign-out.hook'
import { CardScreenAccount } from '../../../_shared/account-menu/account-menu.card-screen-account'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useLegalText } from '../../../_shared/legal-text'
import { NewCompanyForm } from './new-company.form'

export function NewCompanyPage() {
  const { t } = useTranslation('companies')
  const signOut = useAccountSignOut()
  const legal = useLegalText()
  useDocumentTitle(t('new_company.title'))

  return (
    <CardScreen
      title={t('new_company.title')}
      actions={<CardScreenAccount signOut={signOut} />}
      legal={legal}
    >
      <Text>{t('new_company.intro')}</Text>
      <NewCompanyForm />
    </CardScreen>
  )
}
