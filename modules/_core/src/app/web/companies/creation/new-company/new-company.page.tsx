import { Text } from '@workampo/ui/content'
import { FormActions } from '@workampo/ui/forms'
import { CardScreen } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useOwnedLimit } from '#app/use-cases/companies/creation/read-owned-limit/read-owned-limit.hook'
import { useAskForPerson } from '#app/use-cases/companies/limit-requests/ask-for-person/ask-for-person.hook'
import { useAccountSignOut } from '../../../_shared/account-menu/account-menu.account-sign-out.hook'
import { CardScreenAccount } from '../../../_shared/account-menu/account-menu.card-screen-account'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useLegalText } from '../../../_shared/legal-text'
import { RecordSkeleton } from '../../../_shared/record/_shared/record-skeleton'
import { LimitNotice } from '../../_shared/limit-notice/limit-notice/limit-notice'
import { useLimitGate } from '../../_shared/limit-notice/limit-notice/limit-notice.gate.hook'
import { NewCompanyBackLink } from './new-company.back-link'
import { NewCompanyForm } from './new-company.form'

// Who owns as many companies as they may sees the notice instead of the form (#827), and asks for more in it (#829).
export function NewCompanyPage() {
  // The notice's texts too, so that the page does not wait again when it has to show it.
  const { t } = useTranslation(['creation', 'asking'])
  const signOut = useAccountSignOut()
  const legal = useLegalText()
  const limit = useOwnedLimit()
  const ask = useAskForPerson()
  const step = useLimitGate(limit, limit.data)
  useDocumentTitle(t('new_company.title'))

  return (
    <CardScreen
      title={t('new_company.title')}
      actions={<CardScreenAccount signOut={signOut} />}
      legal={legal}
    >
      <Text>{t('new_company.intro')}</Text>
      {step === 'form' && <NewCompanyForm />}
      {step === 'waiting' && <RecordSkeleton label={t('new_company.loading')} />}
      {step === 'full' && (
        <>
          <LimitNotice
            of="companies"
            limit={limit.data}
            ask={ask}
            title={t('new_company.full_title', { count: limit.data?.used ?? 0 })}
            text={t('new_company.full_text')}
          />
          <FormActions>
            <NewCompanyBackLink />
          </FormActions>
        </>
      )}
    </CardScreen>
  )
}
