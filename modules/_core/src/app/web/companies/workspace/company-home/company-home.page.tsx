import { getRouteApi, useLocation } from '@tanstack/react-router'
import { CopyLine } from '@workampo/ui/actions'
import { Card, DescriptionList } from '@workampo/ui/content'
import { Page } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { useCopy } from '../../../_shared/copy/copy.hook'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { longDay } from '../../../_shared/short-date/short-date'
import { firstName } from '../_shared/first-name/first-name'
import { CompanyHomeRole } from './company-home.role'
import { FirstSteps } from './first-steps/first-steps'
import { useFirstSteps } from './first-steps/first-steps.hook'
import { FirstStepsLine } from './first-steps/first-steps.line'

const workspaceRoute = getRouteApi('/c/$slug')

// A company on its subdomain is reached at the origin itself; on the shared host, under /c/{slug}.
function appAddress(slug: string, pathname: string) {
  const { host } = window.location
  return pathname.startsWith(`/c/${slug}`) ? `${host}/c/${slug}` : host
}

// Every home greets the same (docs/design/patterns.md, "Home"): the day, the person by their first name, their role
// and how things are.
export function CompanyHomePage() {
  const { t, i18n } = useTranslation('companies')
  const { slug } = workspaceRoute.useParams()
  const { data } = useCompanyContext(slug)
  const { data: me } = useMe()
  const { pathname } = useLocation()
  const { copyLink } = useCopy()
  const first = useFirstSteps(slug)
  useDocumentTitle(t('shell.home'))
  const address = appAddress(slug, pathname)

  return (
    <Page
      over={longDay(new Date(), i18n.language)}
      title={
        me?.name
          ? t('company_home.greeting', { name: firstName({ name: me.name, email: me.email }) })
          : t('company_home.greeting_no_name')
      }
      under={
        data && (
          <>
            {data.access && <CompanyHomeRole slug={slug} access={data.access} />}
            <FirstStepsLine first={first} />
          </>
        )
      }
    >
      <FirstSteps slug={slug} first={first} />
      <Card heading={t('company_home.address')}>
        <DescriptionList
          items={[
            {
              term: t('company_home.app_address'),
              details: (
                <CopyLine
                  link
                  label={t('company_home.copy_address')}
                  onCopy={() => void copyLink(`${window.location.protocol}//${address}`)}
                >
                  {address}
                </CopyLine>
              ),
              dir: 'ltr',
            },
          ]}
        />
      </Card>
    </Page>
  )
}
