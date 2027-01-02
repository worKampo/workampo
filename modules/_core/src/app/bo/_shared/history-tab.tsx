import { type History, Text } from '@workampo/ui/content'
import { type ComponentProps, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Stack } from '../../web/_shared/layout/_shared/stack'
import { LoadError } from '../../web/_shared/load-error'
import { RecordSkeleton } from '../../web/_shared/record/_shared/record-skeleton'
import { useRetry } from '../../web/_shared/retry.hook'
import { HistoryList } from './history-list'

// «Historial», a tab of the record of a company or a person. `lead` says what it holds, and `none`, that it is empty.
export function HistoryTab({
  query,
  items,
  lead,
  none,
}: {
  query: Parameters<typeof useRetry>[0]
  items: ComponentProps<typeof History>['items'] | undefined
  lead: string
  none: string
}) {
  const { t } = useTranslation('backoffice')
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(query, () => content.current)

  return (
    <Stack ref={content} gap="md" tabIndex={-1}>
      <Text size="xs" tone="muted">
        {lead}
      </Text>
      {!items && !retry.failure && (
        <RecordSkeleton label={t('platform_settings.history.loading')} />
      )}
      {retry.failure && (
        <LoadError
          title={t('platform_settings.history.load_error')}
          detail={t('platform_settings.load_error_detail')}
          error={retry.failure.error}
          {...retry.notice}
        />
      )}
      {items?.length === 0 && <Text tone="muted">{none}</Text>}
      {items && items.length > 0 && (
        <HistoryList label={t('platform_settings.history.title')} items={items} />
      )}
    </Stack>
  )
}
