import { Avatar } from '@workampo/ui/content'
import { Tabs } from '@workampo/ui/layout'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useCompanyRecord } from '#app/use-cases/companies/backoffice/company-record/company-record.hook'
import type { CompanyRow } from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { useLimits } from '#app/use-cases/companies/backoffice/platform-settings/read-limits/read-limits.hook'
import { RouteDrawer } from '../../../../../web/_shared/drawer/route-drawer/route-drawer'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { LoadError } from '../../../../../web/_shared/load-error'
import { DrawerAccess } from '../../../../../web/_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../../web/_shared/record/_shared/record-skeleton'
import { useRetry } from '../../../../../web/_shared/retry.hook'
import { useRecordTab } from '../../../../../web/_shared/tabs/record-tab/record-tab.hook'
import { LimitsTab } from '../../../../_shared/limits/limits-tab/limits-tab'
import { useLimitsNotice } from '../../../../_shared/limits/limits-tab/limits-tab.notice.hook'
import { RecordFacts } from './record.facts'
import { RecordHistory } from './record.history'
import { RecordOwner } from './record.owner'
import { RecordPeople } from './record.people'

// The record of a company: in one tab how it is, since when, in which language and whose it is; in the next,
// who is in it and what happened in it; and, in the last, its limits, the only thing changed here. `row` is what the list
// knows of it, which shows at once.
export function CompanyRecord({ id, row }: { id: string; row: CompanyRow | undefined }) {
  const { t } = useTranslation('backoffice')
  const record = useCompanyRecord(id)
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(record, () =>
    content.current?.querySelector('[role="tab"][aria-selected="true"]'),
  )
  const [tab, setTab] = useRecordTab(['general', 'people', 'history', 'limits'])
  const { data } = record
  const known = record.isMissing ? undefined : (data ?? row)
  const limits = useLimits({ kind: 'company', id: known?.id })
  const notice = useLimitsNotice(limits.data)

  return (
    <RouteDrawer
      param="company"
      type="record"
      readOnly
      title={known?.name ?? t('companies.record.title')}
      avatar={known && <Avatar kind="company" name={known.name} size="lg" />}
      meta={known && `/c/${known.slug}`}
    >
      {record.isMissing ? (
        <DrawerAccess kind="not_found" place={t('shell.name')} />
      ) : (
        <Stack ref={content} gap="lg">
          {retry.failure && (
            <LoadError
              title={t('companies.record.load_error')}
              detail={t('companies.load_error_detail')}
              error={retry.failure.error}
              {...retry.notice}
            />
          )}
          {(data || !retry.failure) && (
            <Tabs
              items={[
                { id: 'general', label: t('companies.record.general') },
                {
                  id: 'people',
                  label: data
                    ? t('companies.record.people_count', { count: data.people.length })
                    : t('companies.record.people'),
                },
                { id: 'history', label: t('platform_settings.history.title') },
                { id: 'limits', label: t('platform_settings.limits.title'), notice },
              ]}
              value={tab}
              onChange={setTab}
              label={t('companies.record.tabs')}
              idPrefix="company"
            >
              {!data && <RecordSkeleton label={t('companies.record.loading')} />}
              {data && tab === 'general' && (
                <Stack gap="lg">
                  <RecordFacts company={data} />
                  <RecordOwner company={data} />
                </Stack>
              )}
              {data && tab === 'people' && <RecordPeople company={data} />}
              {data && tab === 'history' && <RecordHistory id={data.id} />}
              {data && tab === 'limits' && (
                <LimitsTab owner={{ company: data, person: null }} limits={limits} />
              )}
            </Tabs>
          )}
        </Stack>
      )}
    </RouteDrawer>
  )
}
