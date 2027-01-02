import { CardList } from '@workampo/ui/content'
import { EditSurface } from '@workampo/ui/forms'
import { Page } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useStaffRole } from '#app/use-cases/access/staff-role.hook'
import { useDocumentTitle } from '../../../../web/_shared/document-title/document-title'
import { PageSection } from '../../../../web/_shared/layout/_shared/page-section'
import { Stack } from '../../../../web/_shared/layout/_shared/stack'
import { AccountFact } from '../../../../web/companies/workspace/_shared/account-fields/account-fields.fact'
import { AccountLanguage } from '../../../../web/companies/workspace/_shared/account-fields/account-fields.language'
import { AccountName } from '../../../../web/companies/workspace/_shared/account-fields/account-fields.name'

// Mi cuenta in the backoffice: the same account as in the app, with the role in the team and no companies.
export function AccountPage() {
  const { t } = useTranslation(['account', 'companies', 'backoffice'])
  const { data: me } = useMe()
  const role = useStaffRole()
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
                {role && (
                  <AccountFact
                    label={t('backoffice:account.role')}
                    value={t(`backoffice:roles.${role}`)}
                    why={t(
                      role === 'owner'
                        ? 'backoffice:account.role_owner'
                        : 'backoffice:account.role_fixed',
                    )}
                  />
                )}
              </CardList>
            </PageSection>
            <PageSection title={t('preferences.title')}>
              <CardList>
                <AccountLanguage help={t('backoffice:account.language_help')} />
              </CardList>
            </PageSection>
          </Stack>
        </EditSurface>
      )}
    </Page>
  )
}
