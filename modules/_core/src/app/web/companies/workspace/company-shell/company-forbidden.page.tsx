import { getRouteApi, Link } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { Trans, useTranslation } from 'react-i18next'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { NoAccessPage } from '../../../_shared/no-access/no-access-page'

const workspaceRoute = getRouteApi('/c/$slug')

// The 403 inside a company: the person belongs to it (the loader checked), so it names it and goes to its home.
export function CompanyForbidden() {
  const { t } = useTranslation('common')
  const { slug } = workspaceRoute.useParams()
  const { data } = useCompanyContext(slug)

  return (
    <NoAccessPage
      body={
        data ? (
          <Trans
            t={t}
            i18nKey="no_access.company_body"
            values={{ place: data.name }}
            components={{ name: <bdi /> }}
          />
        ) : (
          t('no_access.body')
        )
      }
      home={
        <Link to="/c/$slug" params={{ slug }} className={buttonClassName({ variant: 'secondary' })}>
          {t('system_pages.home')}
        </Link>
      }
    />
  )
}
