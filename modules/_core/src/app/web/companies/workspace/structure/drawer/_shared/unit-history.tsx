import { History, Text } from '@workampo/ui/content'
import { Tooltip } from '@workampo/ui/overlays'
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
  const shown = latest.isError ? undefined : latest.data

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
      {/* An error leaves nothing of before on screen: it may be that the permission is gone. */}
      {shown?.length === 0 && <Text tone="muted">{t('history.none')}</Text>}
      {shown && shown.length > 0 && (
        <History
          label={t('history.latest')}
          items={shown.map((entry) => ({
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
      <Tooltip content={t('history.all_label')} hideOnTouch>
        <RecordButton
          to="/c/$slug/history"
          params={{ slug }}
          search={{ unit: id }}
          aria-label={t('history.all_label')}
          onwards
        >
          {t('history.all')}
        </RecordButton>
      </Tooltip>
    </Stack>
  )
}
