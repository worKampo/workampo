import { Button } from '@workampo/ui/actions'
import { Text, UsageBar } from '@workampo/ui/content'
import { MenuIcon, Tooltip } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import type { LimitUse } from '#app/use-cases/companies/backoffice/platform-settings/company-limits/company-limits.hook'
import { Badge } from '../../../../web/_shared/layout/_shared/badge'
import { CardRow } from '../../../../web/_shared/layout/_shared/card-row'
import { Row } from '../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../web/_shared/layout/_shared/stack'
import { RecordIcons } from '../../../../web/_shared/record/_shared/record-icons'
import { RecordName } from '../../../../web/_shared/record/_shared/record-name'
import { useSettingNames } from '../_shared/setting-names.hook'
import { changeButtonId, type useLimitChanges } from './limits-tab.changes.hook'
import { LimitRequest } from './limits-tab.request'

// A limit in a record: what is used of it, whether the figure is the general one or an exception, what
// they ask for and its changes.
export function Limit({
  limit,
  onAsk,
}: {
  limit: LimitUse
  onAsk: ReturnType<typeof useLimitChanges>['ask']
}) {
  const { t } = useTranslation('backoffice')
  const { nameOf, doesOf, figure, inline } = useSettingNames()
  const { key, used, value, general, level, request } = limit
  const isException = limit.for !== 'all'
  const name = nameOf(key)
  const change = t('platform_settings.change.ask')
  const remove = t('platform_settings.remove.ask')

  return (
    <CardRow>
      <Stack gap="sm" grow>
        <Row justify="between">
          <RecordName>{name}</RecordName>
          {level === 'near' && (
            <Badge tone="warn" dot>
              {t('platform_settings.limits.near')}
            </Badge>
          )}
          {level === 'full' && (
            <Badge tone="negative" dot>
              {t('platform_settings.limits.full')}
            </Badge>
          )}
        </Row>
        <Row justify="between">
          <Text>
            {used === null
              ? figure(value)
              : t(`platform_settings.limits.${value === null ? 'used_no_limit' : 'used_of'}`, {
                  used: inline(used),
                  max: inline(value),
                })}
          </Text>
          <Badge tone={isException ? 'info' : 'plain'}>
            {t(`platform_settings.limits.${isException ? 'exception' : 'general'}`)}
          </Badge>
        </Row>
        {used !== null && value !== null && <UsageBar used={used} max={value} level={level} />}
        {request && (
          <LimitRequest
            name={name}
            request={request}
            onRaise={() => onAsk('raise', limit)}
            onKeep={() => onAsk('keep', limit)}
          />
        )}
        <Text size="xs" tone="muted">
          {doesOf(key)}{' '}
          {isException && t('platform_settings.form.general_is', { value: inline(general) })}
        </Text>
      </Stack>
      <Row gap="xs" fixed>
        <Tooltip content={change} hideOnTouch>
          <Button
            id={changeButtonId(key)}
            variant="secondary"
            size="icon"
            aria-haspopup="dialog"
            aria-label={`${change} ${name}`}
            onClick={() => onAsk('change', limit)}
          >
            <MenuIcon name="edit" />
          </Button>
        </Tooltip>
        {isException && (
          <Tooltip content={remove} hideOnTouch>
            <Button
              variant="secondary"
              size="icon"
              aria-haspopup="dialog"
              aria-label={`${remove} ${name}`}
              onClick={() => onAsk('remove', limit)}
            >
              {RecordIcons.back}
            </Button>
          </Tooltip>
        )}
      </Row>
    </CardRow>
  )
}
