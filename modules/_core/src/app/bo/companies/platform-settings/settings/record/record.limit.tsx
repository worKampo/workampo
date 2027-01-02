import { Button, RiskyAction, RiskyActions } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { SettingRecord } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import { coreLimits } from '#module'
import { Row } from '../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { Facts } from '../../../../../web/_shared/record/_shared/facts'
import { RecordName } from '../../../../../web/_shared/record/_shared/record-name'
import { useSettingNames } from '../../../../_shared/limits/_shared/setting-names.hook'
import { useCanChange } from '../_shared/can-change.hook'

// The figure of a setting beside the one it is measured against, what it means and, for whoever may, to change it or to
// remove the exception.
export function RecordLimit({
  setting,
  onChange,
  onRemove,
}: {
  setting: SettingRecord
  onChange: () => void
  onRemove: () => void
}) {
  const { t } = useTranslation('backoffice')
  const { doesOf, figure } = useSettingNames()
  const canChange = useCanChange(setting)
  const isGeneral = setting.for === 'all'

  return (
    <Stack gap="md">
      <Facts
        items={[
          {
            term: t('platform_settings.list.value'),
            details: <RecordName>{figure(setting.value)}</RecordName>,
          },
          {
            term: t(`platform_settings.record.${isGeneral ? 'start' : 'general'}`),
            details: (
              <RecordName>
                {figure(isGeneral ? coreLimits[setting.key].start : setting.general)}
              </RecordName>
            ),
          },
        ]}
      />
      <Text size="xs" tone="muted">
        {doesOf(setting.key)} {t(`platform_settings.record.rules.${setting.for}`)}
      </Text>
      {canChange ? (
        <Row>
          <Button variant="secondary" size="small" aria-haspopup="dialog" onClick={onChange}>
            {t('platform_settings.change.ask')}
          </Button>
        </Row>
      ) : (
        <Text size="xs" tone="muted">
          {t('platform_settings.record.only_admins')}
        </Text>
      )}
      {!isGeneral && (
        <RiskyActions label={t('platform_settings.record.risky')}>
          <RiskyAction onClick={onRemove}>{t('platform_settings.remove.ask')}</RiskyAction>
        </RiskyActions>
      )}
    </Stack>
  )
}
