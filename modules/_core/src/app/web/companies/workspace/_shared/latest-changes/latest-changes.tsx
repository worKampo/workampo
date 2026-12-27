import { History, Text } from '@workampo/ui/content'
import { Tooltip } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../_shared/load-error'
import { RecordButton } from '../../../../_shared/record/_shared/record-button'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { entryText, targetText } from '../history-names'
import { When } from '../when'
import { Who } from '../who'
import { type ChangesOf, useLatestChanges } from './latest-changes.hook'

// «Historial», a tab of the record of a unit or of a person: their latest changes, and the way to the rest in the
// company's history, filtered the same. `lead` says which changes they are and `allLabel` names that way.
export function LatestChanges({
  slug,
  of,
  lead,
  allLabel,
}: {
  slug: string
  of: ChangesOf
  lead: string
  allLabel: string
}) {
  const { t } = useTranslation('history')
  const latest = useLatestChanges({ slug, of })
  const shown = latest.isError ? undefined : latest.data

  return (
    <Stack gap="md">
      <Text size="xs" tone="muted">
        {lead}
      </Text>
      {latest.isPending && <RecordSkeleton label={t('latest.loading')} />}
      {latest.isError && (
        <LoadError
          title={t('page.load_error')}
          detail={t('page.load_error_detail')}
          error={latest.error}
          onRetry={() => void latest.refetch()}
        />
      )}
      {/* An error leaves nothing of before on screen: it may be that the permission is gone. */}
      {shown?.length === 0 && <Text tone="muted">{t('latest.none')}</Text>}
      {shown && shown.length > 0 && (
        <History
          label={t('latest.title')}
          items={shown.map((entry) => ({
            id: entry.id,
            text: (
              <>
                {entryText(t, entry)} · <bdi>{targetText(t, entry.target)}</bdi>
              </>
            ),
            when: <When entry={entry} />,
            by: <Who entry={entry} />,
          }))}
        />
      )}
      <Tooltip content={allLabel} hideOnTouch>
        <RecordButton
          to="/c/$slug/history"
          params={{ slug }}
          search={of}
          aria-label={allLabel}
          onwards
        >
          {t('latest.all')}
        </RecordButton>
      </Tooltip>
    </Stack>
  )
}
