import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { ChangeTime } from '../../../../../_shared/limits/_shared/change-time'

// Why a setting was last changed and, under it, who did it and when.
export function LastChangeCell({ row: { lastChange } }: { row: SettingRow }) {
  const { t } = useTranslation('backoffice')
  if (!lastChange) return <Text tone="muted">{t('platform_settings.untouched')}</Text>
  const { at, by, reason } = lastChange

  return (
    <Stack>
      <bdi>{reason}</bdi>
      <Text as="div" size="xs" tone="muted">
        {by && (
          <>
            <bdi>{by}</bdi> ·{' '}
          </>
        )}
        <ChangeTime at={at} />
      </Text>
    </Stack>
  )
}
