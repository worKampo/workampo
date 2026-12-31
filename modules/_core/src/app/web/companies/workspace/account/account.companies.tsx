import { Link, useParams } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { CardList, Text } from '@workampo/ui/content'
import { Tooltip } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import { useMyCompanies } from '#app/use-cases/companies/selection/list-my-companies/list-my-companies.hook'
import { PageSection } from '../../../_shared/layout/_shared/page-section'
import { Row } from '../../../_shared/layout/_shared/row'
import { LoadError } from '../../../_shared/load-error'
import { RecordSkeleton } from '../../../_shared/record/_shared/record-skeleton'
import { CompanyRowLink } from '../../_shared/company-row-link'
import { useCompanyPicker } from '../../selection/company-picker/company-picker.hook'
import { useRetry } from '../_shared/retry.hook'
import { useSeeMore } from '../_shared/see-more.hook'
import { WorkspaceIcons } from '../_shared/workspace-icons'

const FIRST = 5

// My companies, as «Elige una empresa» reads them, and where whoever already has one creates another.
export function AccountCompanies() {
  const { t, i18n } = useTranslation(['account', 'companies'])
  const { slug } = useParams({ strict: false })
  const query = useMyCompanies()
  const { companies } = useCompanyPicker(i18n.language)
  const { all, seeMore, list } = useSeeMore(FIRST)
  const retry = useRetry(query, () => list.current?.querySelector('a'))
  const visible = all ? companies : companies?.slice(0, FIRST)
  const hidden = (companies?.length ?? 0) - (visible?.length ?? 0)

  return (
    <PageSection
      title={t('companies.title')}
      action={
        <Tooltip content={t('companies.create_other')} hideOnTouch>
          <Link
            to="/companies/new"
            state={{ fromAccount: { slug } }}
            aria-label={t('companies.create_other')}
            className={buttonClassName({ variant: 'secondary', size: 'icon' })}
          >
            {WorkspaceIcons.plus}
          </Link>
        </Tooltip>
      }
    >
      {!companies && retry.failure && (
        <LoadError
          title={t('companies.load_error')}
          detail={t('companies.load_error_detail')}
          error={retry.failure.error}
          {...retry.notice}
        />
      )}
      {!companies && !retry.failure && <RecordSkeleton label={t('companies.loading')} />}
      {companies?.length === 0 && <Text tone="muted">{t('companies.none')}</Text>}
      {visible && visible.length > 0 && (
        <CardList ref={list}>
          {visible.map((company) => (
            <li key={company.slug}>
              <CompanyRowLink
                company={company}
                // Whoever only has accesses below the company has no role in it.
                subtitle={
                  company.role ? t(`companies:shell.roles.${company.role}`) : `/c/${company.slug}`
                }
              />
            </li>
          ))}
        </CardList>
      )}
      {hidden > 0 && (
        <Row>
          <Button variant="subtle" size="small" onClick={seeMore}>
            {t('companies.see_more', { count: hidden })}
          </Button>
        </Row>
      )}
    </PageSection>
  )
}
