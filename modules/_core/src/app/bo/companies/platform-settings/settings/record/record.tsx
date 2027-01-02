import { Text } from '@workampo/ui/content'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { useSettingRecord } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import { RouteDrawer } from '../../../../../web/_shared/drawer/route-drawer/route-drawer'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { LoadError } from '../../../../../web/_shared/load-error'
import { DrawerAccess } from '../../../../../web/_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../../web/_shared/record/_shared/record-skeleton'
import { useRetry } from '../../../../../web/_shared/retry.hook'
import { useSettingNames } from '../../../../_shared/limits/_shared/setting-names.hook'
import { RecordHistory } from './record.history'
import { RecordLimit } from './record.limit'

// The record of a setting: what it is, for whom, its figure and every change with its reason. `row` is what the list
// knows of it, which shows at once.
export function SettingRecord({
  id,
  row,
  onChange,
  onRemove,
}: {
  id: string
  row: SettingRow | undefined
  onChange: (setting: SettingRow) => void
  onRemove: (setting: SettingRow) => void
}) {
  const { t } = useTranslation('backoffice')
  const { nameOf, whoOf } = useSettingNames()
  const record = useSettingRecord(id)
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(record, () => content.current)
  const { data } = record
  const known = record.isMissing ? undefined : (data ?? row)

  return (
    <RouteDrawer
      param="setting"
      type="record"
      readOnly
      title={known ? nameOf(known.key) : t('platform_settings.record.title')}
      meta={
        known && (
          <Text as="div" size="xs" tone="muted">
            <bdi>
              {known.for === 'all' ? t('platform_settings.record.for_everyone') : whoOf(known)}
            </bdi>
          </Text>
        )
      }
    >
      {record.isMissing ? (
        <DrawerAccess kind="not_found" place={t('shell.name')} />
      ) : (
        <Stack ref={content} gap="lg" tabIndex={-1}>
          {retry.failure && (
            <LoadError
              title={t('platform_settings.record.load_error')}
              detail={t('platform_settings.load_error_detail')}
              error={retry.failure.error}
              {...retry.notice}
            />
          )}
          {!data && !retry.failure && (
            <RecordSkeleton label={t('platform_settings.record.loading')} />
          )}
          {data && (
            <>
              <RecordLimit
                setting={data}
                onChange={() => onChange(data)}
                onRemove={() => onRemove(data)}
              />
              <RecordHistory history={data.history} />
            </>
          )}
        </Stack>
      )}
    </RouteDrawer>
  )
}
