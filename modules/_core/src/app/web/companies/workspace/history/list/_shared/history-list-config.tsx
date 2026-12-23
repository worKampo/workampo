import type { ListConfig, ListPagerConfig } from '@workampo/ui/data'
import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { historyList } from '#domain/companies/history/_shared/history-list'
import { NameLink } from '../../../../../_shared/layout/_shared/name-link'
import { AreaBadge } from '../../_shared/area-badge'
import { actionText } from '../../_shared/history-names'
import { About } from './about'
import { HistoryCard } from './history-card'
import { When } from './when'
import { Where } from './where'
import { Who } from './who'

// The table of the history: read-only, by date in both ways and by nothing else, since it is read by cursor. Its filters
// come with ticket #597.
export function useHistoryListConfig({
  days,
  widen,
  onOpen,
  hrefOf,
}: {
  days: number
  // Undefined once the period is the widest.
  widen: (() => void) | undefined
  // The record of an entry: a new function on each draw, so it is read when it is pressed.
  onOpen: (id: string) => void
  hrefOf: (id: string) => string
}): ListConfig<HistoryEntry> {
  const { t } = useTranslation('history')
  const opener = useRef(onOpen)
  useEffect(() => {
    opener.current = onOpen
  })

  return useMemo(() => {
    const open = (id: string) => opener.current(id)
    const pager: ListPagerConfig = {
      more: true,
      tail: t('list.period', { days }),
      end: {
        text: t('list.end', { days }),
        ...(widen && { action: { label: t('list.widen'), act: widen } }),
      },
    }

    return {
      spec: historyList,
      noun: {
        one: t('list.noun_singular'),
        many: t('list.noun_plural'),
        none: t('list.none', { days }),
      },
      rowId: (entry) => entry.id,
      columns: [
        {
          id: 'createdAt',
          label: t('list.when'),
          // Room for the longest one, of another year in Catalan or English.
          width: 200,
          sort: 'date',
          cell: (entry) => <When entry={entry} />,
        },
        { id: 'who', label: t('list.who'), width: 200, cell: (entry) => <Who entry={entry} /> },
        {
          id: 'action',
          label: t('list.action'),
          width: 200,
          cell: (entry) => (
            <NameLink href={hrefOf(entry.id)} onOpen={() => open(entry.id)} weight="medium">
              {actionText(t, entry.action)}
            </NameLink>
          ),
        },
        {
          id: 'about',
          label: t('list.about'),
          width: 228,
          cell: (entry) => <About entry={entry} />,
        },
        {
          id: 'where',
          label: t('list.where'),
          width: 200,
          cell: (entry) => <Where entry={entry} />,
        },
        {
          id: 'area',
          label: t('list.area'),
          width: 120,
          hidden: true,
          cell: (entry) => <AreaBadge area={entry.area} />,
        },
      ],
      card: (entry) => <HistoryCard entry={entry} href={hrefOf(entry.id)} onOpen={open} />,
      pager,
      emptyText: widen ? t('list.none_widen') : t('list.none_text', { days }),
      export: 'front',
    }
  }, [t, days, widen, hrefOf])
}
