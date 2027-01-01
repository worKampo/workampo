import { getRouteApi } from '@tanstack/react-router'
import { CardList } from '@workampo/ui/content'
import { EditSurface } from '@workampo/ui/forms'
import { Page } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { CompanyAddress } from './_shared/company-address'
import { CompanyName } from './_shared/company-name'
import { DefaultLanguage } from './default-language/default-language'
import { Ownership } from './ownership/ownership'
import { CompanyTimeZone } from './time-zone/time-zone'

const settingsRoute = getRouteApi('/c/$slug/settings')

// Empresa › Configuración: the data of the company, each saved on its own.
export function SettingsPage() {
  const { t } = useTranslation('settings')
  const { slug } = settingsRoute.useParams()
  const company = useCompanyContext(slug).data
  const title = t('page.title')
  useDocumentTitle(title)

  return (
    <Page title={title}>
      {company && (
        <>
          <EditSurface type="settings">
            <CardList>
              <CompanyName slug={slug} name={company.name} />
              <CompanyAddress slug={slug} />
              <DefaultLanguage slug={slug} language={company.defaultLanguage} />
              <CompanyTimeZone slug={slug} country={company.country} timeZone={company.timeZone} />
            </CardList>
          </EditSurface>
          <Ownership slug={slug} company={company} />
        </>
      )}
    </Page>
  )
}
