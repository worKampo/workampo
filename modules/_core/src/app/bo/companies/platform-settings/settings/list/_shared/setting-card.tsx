import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { NameLink } from '../../../../../../web/_shared/layout/_shared/name-link'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { useSettingNames } from '../../../../../_shared/limits/_shared/setting-names.hook'
import { LastChangeCell } from './last-change-cell'

// A setting on a phone: what it is with its figure, for whom and, under it, its last change.
export function SettingCard({
  row,
  href,
  onOpen,
}: {
  row: SettingRow
  href: string
  onOpen: () => void
}) {
  const { t } = useTranslation('backoffice')
  const { nameOf, whoOf, figure } = useSettingNames()

  return (
    <Stack gap="xs">
      <Row gap="md" align="start" justify="between">
        <NameLink href={href} onOpen={onOpen} weight="medium">
          {nameOf(row.key)}
        </NameLink>
        <Text as="div" weight="medium">
          {figure(row.value)}
        </Text>
      </Row>
      <Text as="div">
        <bdi>{whoOf(row)}</bdi>
      </Text>
      <Text as="div" size="xs" tone="muted">
        {row.lastChange ? <LastChangeCell row={row} /> : t('platform_settings.untouched')}
      </Text>
    </Stack>
  )
}
