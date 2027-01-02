import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { SettingEntry } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import { RecordSection } from '../../../../../web/_shared/record/record-section/record-section'
import { HistoryList } from '../../../../_shared/history-list'
import { ChangeBy } from '../../../../_shared/limits/_shared/change-by'
import { ChangeTime } from '../../../../_shared/limits/_shared/change-time'
import { useSettingNames } from '../../../../_shared/limits/_shared/setting-names.hook'

// What was done with a setting, the latest first: the change, who did it and why.
export function RecordHistory({ history }: { history: SettingEntry[] }) {
  const { t } = useTranslation('backoffice')
  const { doneOf } = useSettingNames()
  const label = t('platform_settings.history.title')

  return (
    <RecordSection title={label}>
      {history.length === 0 ? (
        <Text tone="muted">{t('platform_settings.history.none')}</Text>
      ) : (
        <HistoryList
          label={label}
          items={history.map(({ id, step, at, by, reason }) => ({
            id,
            text: doneOf(step),
            when: <ChangeTime at={at} />,
            by: <ChangeBy by={by} reason={reason} />,
          }))}
        />
      )}
    </RecordSection>
  )
}
