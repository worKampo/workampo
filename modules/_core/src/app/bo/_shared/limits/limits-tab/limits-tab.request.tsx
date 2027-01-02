import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { useTranslation } from 'react-i18next'
import type { LimitUse } from '#app/use-cases/companies/backoffice/platform-settings/company-limits/company-limits.hook'
import { Row } from '../../../../web/_shared/layout/_shared/row'
import { ChangeTime } from '../_shared/change-time'
import { useSettingNames } from '../_shared/setting-names.hook'

// What they ask for, under the limit it is about: how many, who and when, what for, and the two answers.
export function LimitRequest({
  name,
  request: { asked, by, at, purpose },
  onRaise,
  onKeep,
}: {
  name: string
  request: NonNullable<LimitUse['request']>
  onRaise: () => void
  onKeep: () => void
}) {
  const { t } = useTranslation('backoffice')
  const { inline } = useSettingNames()

  return (
    <Banner
      variant="info"
      role="group"
      aria-label={t('platform_settings.request.label', { name })}
      foot={
        <Row wrap>
          <Button size="small" aria-haspopup="dialog" onClick={onRaise}>
            {t('platform_settings.request.raise')}
          </Button>
          <Button variant="secondary" size="small" aria-haspopup="dialog" onClick={onKeep}>
            {t('platform_settings.request.keep')}
          </Button>
        </Row>
      }
    >
      <Text weight="medium">
        {t('platform_settings.request.asks', { asked: inline(asked) })} ·{' '}
        {by && (
          <>
            <bdi>{by}</bdi>,{' '}
          </>
        )}
        <ChangeTime at={at} />
      </Text>
      {purpose && <Text tone="muted">{t('platform_settings.request.purpose', { purpose })}</Text>}
    </Banner>
  )
}
