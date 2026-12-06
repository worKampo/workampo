import { Text } from '@workampo/ui/content'
import { CardScreen } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useSignOut } from '#app/use-cases/access/session/sign-out/sign-out.hook'
import { CardScreenAccount } from '../../../_shared/account-menu/card-screen-account'
import { NewCompanyForm } from './new-company-form'

export function NewCompanyPage() {
  const { t } = useTranslation('companies')
  const signOut = useSignOut()

  return (
    <CardScreen title={t('new_company.title')} footer={<CardScreenAccount signOut={signOut} />}>
      <Text>{t('new_company.intro')}</Text>
      <NewCompanyForm />
    </CardScreen>
  )
}
