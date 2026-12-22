import { getRouteApi, Link } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Page } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { useDocumentTitle } from '../../../../_shared/document-title/document-title'

const workspaceRoute = getRouteApi('/c/$slug')

// Inside a company the person belongs to: the loader already cached its context.
export function CompanyPageNotFoundPage() {
  const { t } = useTranslation('companies')
  const { slug } = workspaceRoute.useParams()
  const { data } = useCompanyContext(slug)
  useDocumentTitle(t('page_not_found.title'))

  return (
    <Page title={t('page_not_found.title')} align="start">
      <Text tone="muted">{t('page_not_found.body')}</Text>
      <Link
        to="/c/$slug"
        params={{ slug }}
        activeOptions={{ exact: true }}
        className={buttonClassName({ variant: 'secondary' })}
      >
        {t('page_not_found.back', { name: data?.name })}
      </Link>
    </Page>
  )
}
