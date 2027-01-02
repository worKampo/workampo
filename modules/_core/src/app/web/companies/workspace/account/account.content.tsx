import { CardList } from '@workampo/ui/content'
import { EditSurface } from '@workampo/ui/forms'
import { Page } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { PageSection } from '../../../_shared/layout/_shared/page-section'
import { Stack } from '../../../_shared/layout/_shared/stack'
import { AccountFact } from '../_shared/account-fields/account-fields.fact'
import { AccountLanguage } from '../_shared/account-fields/account-fields.language'
import { AccountName } from '../_shared/account-fields/account-fields.name'
import { AccountCompanies } from './account-companies/account-companies'

// Mi cuenta: what is of the person, the same inside a company and outside any.
export function AccountContent() {
  const { t } = useTranslation(['account', 'companies'])
  const { data: me } = useMe()
  const title = t('companies:shell.account.my_account')
  useDocumentTitle(title)

  return (
    <Page title={title}>
      {me && (
        <EditSurface type="settings">
          <Stack gap="lg">
            <PageSection title={t('profile.title')}>
              <CardList>
                <AccountName me={me} />
                <AccountFact
                  label={t('profile.email')}
                  value={me.email}
                  why={t('profile.managed')}
                />
              </CardList>
            </PageSection>
            <PageSection title={t('preferences.title')}>
              <CardList>
                <AccountLanguage help={t('preferences.language_help')} />
              </CardList>
            </PageSection>
            <AccountCompanies />
          </Stack>
        </EditSurface>
      )}
    </Page>
  )
}
