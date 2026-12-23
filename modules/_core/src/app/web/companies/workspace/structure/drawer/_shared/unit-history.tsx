import { History, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../../_shared/load-error'
import { RecordButton } from '../../../../../_shared/record/_shared/record-button'
import { RecordSkeleton } from '../../../../../_shared/record/_shared/record-skeleton'
import { actionText, targetText } from '../../../history/_shared/history-names'
import { When } from '../../../history/_shared/when'
import { Who } from '../../../history/_shared/who'
import { useLatestChanges } from './use-latest-changes'

// «Historial»: the latest changes of the unit and of what it has inside. The rest is in the company's history.
export function UnitHistory({ slug, id }: { slug: string; id: string }) {
  const { t } = useTranslation(['structure', 'history'])
  const latest = useLatestChanges({ slug, unitId: id })
  const texts = useTranslation('history').t

  return (
    <Stack gap="md">
      <Text size="xs" tone="muted">
        {t('history.lead')}
      </Text>
      {latest.isPending && <RecordSkeleton label={t('history.loading')} />}
      {latest.isError && (
        <LoadError
          title={texts('page.load_error')}
          detail={texts('page.load_error_detail')}
          error={latest.error}
          onRetry={() => void latest.refetch()}
        />
      )}
      {latest.data?.length === 0 && <Text tone="muted">{t('history.none')}</Text>}
      {latest.data && latest.data.length > 0 && (
        <History
          label={t('history.latest')}
          items={latest.data.map((entry) => ({
            id: entry.id,
            text: (
              <>
                {actionText(texts, entry.action)} · <bdi>{targetText(texts, entry.target)}</bdi>
              </>
            ),
            when: <When entry={entry} />,
            by: <Who entry={entry} />,
          }))}
        />
      )}
      <RecordButton
        to="/c/$slug/history"
        params={{ slug }}
        search={{ unit: id }}
        aria-label={t('history.all_label')}
        onwards
      >
        {t('history.all')}
      </RecordButton>
    </Stack>
  )
}
