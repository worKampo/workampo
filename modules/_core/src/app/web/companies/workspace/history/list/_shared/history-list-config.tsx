import type { ListConfig, ListFilterGroup, ListPagerConfig } from '@workampo/ui/data'
import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { entryText, type T } from '../../../../../_shared/history-names'
import { NameLink } from '../../../../../_shared/layout/_shared/name-link'
import { When } from '../../../_shared/when'
import { Who } from '../../../_shared/who'
import { AreaBadge } from '../../_shared/area-badge'
import { rangeText, widerThan } from '../../history.period'
import { historyPageList } from '../../history.search'
import { About } from './about'
import { HistoryCard } from './history-card'
import { Where } from './where'

// The table of the history: read-only, by date in both ways and by nothing else, since it is read by cursor.
export function useHistoryListConfig({
  period,
  filtered,
  filters,
  onWiden,
  onOpen,
  hrefOf,
}: {
  period: string
  // By something else than the period.
  filtered: boolean
  filters: ListFilterGroup<HistoryEntry>[]
  // These two are new functions on each draw, so they are read when they are pressed.
  onWiden: (period: string) => void
  onOpen: (id: string) => void
  hrefOf: (id: string) => string
}): ListConfig<HistoryEntry> {
  const { t, i18n } = useTranslation('history')
  const { language } = i18n
  const latest = useRef({ onOpen, onWiden })
  useEffect(() => {
    latest.current = { onOpen, onWiden }
  })

  return useMemo(() => {
    const open = (id: string) => latest.current.onOpen(id)
    const texts = periodTexts(t, { period, language })
    const wider = widerThan(period)
    const pager: ListPagerConfig = {
      more: true,
      tail: texts.tail,
      end: {
        text: texts.end,
        ...(wider && {
          action: {
            label: t('list.widen', { days: wider }),
            act: () => latest.current.onWiden(wider),
          },
        }),
      },
    }

    return {
      spec: historyPageList,
      filters,
      noun: {
        one: t('list.noun_singular'),
        many: t('list.noun_plural'),
        all: t('list.noun_all'),
        none: filtered ? t('list.none_filtered') : texts.none,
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
              {entryText(t, entry)}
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
      emptyText: filtered ? t('list.none_filtered_text') : texts.noneText,
      export: 'front',
    }
  }, [t, language, period, filtered, filters, hrefOf])
}

// What the list says of its period: after the count, at its end and when it is empty.
function periodTexts(t: T, { period, language }: { period: string; language: string }) {
  const range = rangeText(t, { period, language })
  if (range !== undefined)
    return {
      tail: range,
      end: t('list.end_custom'),
      none: t('list.none_custom'),
      noneText: t('list.none_custom_text'),
    }
  if (period === '1')
    return {
      tail: t('list.period_today'),
      end: t('list.end_today'),
      none: t('list.none_today'),
      noneText: t('list.none_widen'),
    }
  const days = { days: period }

  return {
    tail: t('list.period', days),
    end: t('list.end', days),
    none: t('list.none', days),
    noneText: widerThan(period) ? t('list.none_widen') : t('list.none_text', days),
  }
}
