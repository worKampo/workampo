import { Button } from '@workampo/ui/actions'
import { History, Text } from '@workampo/ui/content'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SettingEntry } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { RecordSection } from '../../../../../web/_shared/record/record-section/record-section'
import { ChangeTime } from '../_shared/change-time'
import { useSettingNames } from '../_shared/setting-names.hook'

const SHOWN = 5

// What was done with a setting, the latest first: the change, who did it and why.
export function RecordHistory({ history }: { history: SettingEntry[] }) {
  const { t } = useTranslation('backoffice')
  const { inline } = useSettingNames()
  const [all, setAll] = useState(false)
  const label = t('platform_settings.history.title')
  const more = all ? 0 : history.length - SHOWN

  function done({ step }: SettingEntry) {
    if (step.kind === 'created')
      return t('platform_settings.history.created', { value: inline(step.after) })
    if (step.kind === 'removed')
      return t('platform_settings.history.removed', { value: inline(step.before) })

    return t('platform_settings.history.changed', {
      before: inline(step.before),
      after: inline(step.after),
    })
  }

  return (
    <RecordSection title={label}>
      {history.length === 0 ? (
        <Text tone="muted">{t('platform_settings.history.none')}</Text>
      ) : (
        <Stack gap="sm">
          <History
            label={label}
            items={(all ? history : history.slice(0, SHOWN)).map((entry) => ({
              id: entry.id,
              text: done(entry),
              when: <ChangeTime at={entry.at} />,
              by: (
                <span>
                  {entry.by && (
                    <>
                      <bdi>{entry.by}</bdi> ·{' '}
                    </>
                  )}
                  {t('platform_settings.history.reason')} <bdi>{entry.reason}</bdi>
                </span>
              ),
            }))}
          />
          {more > 0 && (
            <Button variant="ghost" size="small" onClick={() => setAll(true)}>
              {t('platform_settings.history.more', { count: more })}
            </Button>
          )}
        </Stack>
      )}
    </RecordSection>
  )
}
