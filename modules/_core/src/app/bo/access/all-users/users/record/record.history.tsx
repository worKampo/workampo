import { useTranslation } from 'react-i18next'
import { usePersonHistory } from '#app/use-cases/companies/backoffice/platform-settings/person-history/person-history.hook'
import type { PlatformSettingKey } from '#domain/companies/platform-settings/platform-settings'
import { HistoryTab } from '../../../../_shared/history-tab'
import { ChangeBy } from '../../../../_shared/limits/_shared/change-by'
import { ChangeTime } from '../../../../_shared/limits/_shared/change-time'
import { useSettingNames } from '../../../../_shared/limits/_shared/setting-names.hook'

// «Historial»: what the team did with the person's own limits, who it was and why.
export function RecordHistory({ id }: { id: string }) {
  const { t } = useTranslation('backoffice')
  const { nameOf, doneOf } = useSettingNames()
  const history = usePersonHistory(id)

  return (
    <HistoryTab
      query={history}
      lead={t('users.record.history_lead')}
      none={t('users.record.history_none')}
      items={history.data?.flatMap(({ id: entryId, at, by, reason, setting }) =>
        setting
          ? {
              id: entryId,
              text: `${nameOf(setting.key as PlatformSettingKey)} · ${doneOf(setting.step)}`,
              when: <ChangeTime at={at} />,
              by: <ChangeBy by={by} reason={reason} />,
            }
          : [],
      )}
    />
  )
}
