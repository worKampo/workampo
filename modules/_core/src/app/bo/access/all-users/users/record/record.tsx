import { CopyLine } from '@workampo/ui/actions'
import { Avatar } from '@workampo/ui/content'
import { Tabs } from '@workampo/ui/layout'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { UserRow } from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { useUserRecord } from '#app/use-cases/access/backoffice/user-record/user-record.hook'
import { useLimits } from '#app/use-cases/companies/backoffice/platform-settings/read-limits/read-limits.hook'
import { useCopy } from '../../../../../web/_shared/copy/copy.hook'
import { RouteDrawer } from '../../../../../web/_shared/drawer/route-drawer/route-drawer'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { LoadError } from '../../../../../web/_shared/load-error'
import { DrawerAccess } from '../../../../../web/_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../../web/_shared/record/_shared/record-skeleton'
import { useRetry } from '../../../../../web/_shared/retry.hook'
import { useRecordTab } from '../../../../../web/_shared/tabs/record-tab/record-tab.hook'
import { LimitsTab } from '../../../../_shared/limits/limits-tab/limits-tab'
import { useLimitsNotice } from '../../../../_shared/limits/limits-tab/limits-tab.notice.hook'
import { RecordCompanies } from './record.companies'
import { RecordFacts } from './record.facts'
import { RecordHistory } from './record.history'

// The record of an account: in one tab since when, its language and its companies; in another, what the team did with its
// limits; and, in the last, those limits, the only thing changed here. `row` is what the list knows of it, which shows at
// once.
export function UserRecord({ id, row }: { id: string; row: UserRow | undefined }) {
  const { t } = useTranslation('backoffice')
  const record = useUserRecord(id)
  const { copyText } = useCopy()
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(record, () =>
    content.current?.querySelector('[role="tab"][aria-selected="true"]'),
  )
  const [tab, setTab] = useRecordTab(['companies', 'history', 'limits'])
  const { data } = record
  const known = record.isMissing ? undefined : (data ?? row)
  const limits = useLimits({ kind: 'person', id: known?.id })
  const notice = useLimitsNotice(limits.data)
  const name = known && (known.name || known.email)
  // The email goes under the name or, without one, is the title: its copy goes with it.
  const copy = known && {
    label: t('users.record.copy_email'),
    onCopy: () => void copyText(known.email, t('users.record.email_copied')),
  }

  return (
    <RouteDrawer
      param="user"
      type="record"
      readOnly
      title={name ?? t('users.record.title')}
      avatar={name !== undefined && <Avatar kind="person" name={name} size="lg" />}
      meta={known?.name && copy && <CopyLine {...copy}>{known.email}</CopyLine>}
      titleCopy={known?.name ? undefined : copy}
    >
      {record.isMissing ? (
        <DrawerAccess kind="not_found" place={t('shell.name')} />
      ) : (
        <Stack ref={content} gap="lg">
          {retry.failure && (
            <LoadError
              title={t('users.record.load_error')}
              detail={t('users.load_error_detail')}
              error={retry.failure.error}
              {...retry.notice}
            />
          )}
          {(data || !retry.failure) && (
            <Tabs
              items={[
                {
                  id: 'companies',
                  label: data
                    ? t('users.record.companies_count', { count: data.companies.length })
                    : t('users.list.companies'),
                },
                { id: 'history', label: t('platform_settings.history.title') },
                { id: 'limits', label: t('platform_settings.limits.title'), notice },
              ]}
              value={tab}
              onChange={setTab}
              label={t('users.record.tabs')}
              idPrefix="user"
            >
              {!data && <RecordSkeleton label={t('users.record.loading')} />}
              {data && tab === 'companies' && (
                <Stack gap="lg">
                  <RecordFacts user={data} />
                  <RecordCompanies companies={data.companies} />
                </Stack>
              )}
              {data && tab === 'history' && <RecordHistory id={data.id} />}
              {data && tab === 'limits' && (
                <LimitsTab owner={{ company: null, person: data }} limits={limits} />
              )}
            </Tabs>
          )}
        </Stack>
      )}
    </RouteDrawer>
  )
}
