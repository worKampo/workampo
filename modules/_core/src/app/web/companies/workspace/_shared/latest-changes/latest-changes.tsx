import { History, Text } from '@workampo/ui/content'
import { Tooltip } from '@workampo/ui/overlays'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { entryText, targetText } from '../../../../_shared/history-names'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../_shared/load-error'
import { RecordButton } from '../../../../_shared/record/_shared/record-button'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { useRetry } from '../../../../_shared/retry.hook'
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
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(latest, () => content.current?.querySelector('li') ?? content.current)
  const shown = retry.failure ? undefined : latest.data

  return (
    <Stack ref={content} gap="md">
      <Text size="xs" tone="muted">
        {lead}
      </Text>
      {latest.isPending && !retry.failure && <RecordSkeleton label={t('latest.loading')} />}
      {retry.failure && (
        <LoadError
          title={t('page.load_error')}
          detail={t('page.load_error_detail')}
          error={retry.failure.error}
          {...retry.notice}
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
