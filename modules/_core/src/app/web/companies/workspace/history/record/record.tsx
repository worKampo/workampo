import { Text } from '@workampo/ui/content'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import {
  isNoEntry,
  useHistoryEntry,
} from '#app/use-cases/companies/history/read-entry/read-entry.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { RouteDrawer } from '../../../../_shared/drawer/route-drawer/route-drawer'
import { entryText } from '../../../../_shared/history-names'
import { NameLink } from '../../../../_shared/layout/_shared/name-link'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../_shared/load-error'
import { DrawerAccess } from '../../../../_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { RecordSection } from '../../../../_shared/record/record-section/record-section'
import { useRetry } from '../../../../_shared/retry.hook'
import { useKindName } from '../../_shared/use-kind-name'
import { RecordChanges } from './record.changes'
import { RecordConsequences } from './record.consequences'
import { RecordFacts } from './record.facts'
import { RecordSameRequest } from './record.same-request'
import { sentenceOf } from './record.sentence'
import { RecordUndo } from './record.undo'

// A unit's type as it reads today: an entry keeps the key of a core type or, before the keys, its name.
function withKindNames(changes: HistoryEntry['changes'], nameOf: (kind: string) => string) {
  const named = (value: HistoryEntry['changes'][number]['after']) =>
    typeof value === 'string' ? nameOf(value) : value

  return changes.map((change) =>
    change.field === 'kind'
      ? { ...change, before: named(change.before), after: named(change.after) }
      : change,
  )
}

// The record of an entry, read-only: what the list already knows shows at once, and the paths and the other entries of
// its request when they arrive. `items` are the ones loaded, which ↑ ↓ walk; one opened by a link may not be there.
export function HistoryRecord({
  slug,
  id,
  items,
  onMove,
  hrefOf,
}: {
  slug: string
  id: string
  items: HistoryEntry[]
  onMove: (id: string) => void
  hrefOf: (id: string) => string
}) {
  const { t } = useTranslation('history')
  const company = useCompanyContext(slug)
  const record = useHistoryEntry({ slug, id })
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry({ ...record, of: id }, () => content.current?.firstElementChild)
  const index = items.findIndex((item) => item.id === id)
  const entry = record.data ?? items[index]
  const nameOf = useKindName()
  const changes = entry ? withKindNames(entry.changes, nameOf) : []
  const isMissing = isNoEntry(record.error)
  const undone = entry?.undoes

  return (
    <RouteDrawer
      param="entry"
      type="record"
      readOnly
      title={entry && !isMissing ? entryText(t, entry) : t('record.title')}
      steps={{
        previous: items[index - 1]?.id,
        next: index === -1 ? undefined : items[index + 1]?.id,
      }}
    >
      {isMissing ? (
        <DrawerAccess kind="not_found" place={company.data?.name ?? ''} />
      ) : (
        <Stack ref={content} gap="lg">
          {retry.failure && (
            <LoadError
              title={t('record.load_error')}
              detail={t('page.load_error_detail')}
              error={retry.failure.error}
              {...retry.notice}
            />
          )}
          {!entry && !retry.failure && <RecordSkeleton label={t('record.loading')} />}
          {entry && (
            <>
              <RecordFacts slug={slug} entry={entry} paths={record.data?.paths} />
              <RecordSection title={t('record.what')}>
                <Text>{sentenceOf(t, { ...entry, changes })}</Text>
              </RecordSection>
              <RecordChanges changes={changes}>
                {undone && (
                  <Text as="div" size="xs">
                    <NameLink
                      href={hrefOf(undone.id)}
                      onOpen={() => onMove(undone.id)}
                      weight="medium"
                      underline
                    >
                      {t('record.see_undone')}
                    </NameLink>
                  </Text>
                )}
              </RecordChanges>
              <RecordConsequences consequences={entry.consequences} />
              <RecordSameRequest
                title={t(
                  entry.actor.type === 'support' ? 'record.same_access' : 'record.same_change',
                )}
                entries={record.data?.sameRequest ?? []}
                onOpen={onMove}
                hrefOf={hrefOf}
              />
              {entry.actor.type === 'support' && (
                <Text size="xs" tone="muted">
                  {t('record.by_support')}
                </Text>
              )}
              {record.data?.canUndo && <RecordUndo key={id} slug={slug} id={id} />}
            </>
          )}
        </Stack>
      )}
    </RouteDrawer>
  )
}
