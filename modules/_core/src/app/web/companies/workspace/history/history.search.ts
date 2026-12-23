import { type ListConfig, listStateFromSearch } from '@workampo/ui/data'
import { useMemo } from 'react'
import type { HistoryFilter, HistoryRequest } from '#app/use-cases/companies/_api/history.api'
import { historyList } from '#domain/companies/history/_shared/history-list'
import { DEFAULT_PERIOD, PERIODS, rangeOf, spanOf } from './history.period'

type Search = Record<string, unknown>

const FILTERS: HistoryFilter[] = ['area', 'action', 'actorId', 'targetId', 'unitId']

// The page's list: the API's, with its two instants as one period.
export const historyPageList = {
  ...historyList,
  filters: { ...historyList.filters, period: {} },
}

// Any value of a filter is good here: which ones the page has a name for is not known until it draws.
const ADDRESS: ListConfig<never> = {
  spec: historyPageList,
  noun: { one: '', many: '', none: '' },
  rowId: () => '',
  columns: [],
  filters: [
    {
      id: 'period',
      label: '',
      single: { def: DEFAULT_PERIOD },
      options: PERIODS.map((value) => ({ value, label: value })),
      nameOf: (value) => (rangeOf(value) ? value : undefined),
    },
    ...FILTERS.map((id) => ({ id, label: '', options: [], nameOf: (value: string) => value })),
  ],
}

// The short params a link from another page brings are the filters they stand for; the filter's own wins.
export function historySearch({ about, unit, ...search }: Search): Search {
  return {
    ...(about !== undefined && { 'f.targetId': about }),
    ...(unit !== undefined && { 'f.unitId': unit }),
    ...search,
  }
}

// What the address asks for. The rest of it (the columns, the open record) is the page's.
function askedOf(search: Search) {
  const { sort, pageSize, f } = listStateFromSearch(ADDRESS, historySearch(search))
  const filters: HistoryRequest['filters'] = {}
  for (const id of FILTERS) if (f[id]) filters[id] = f[id]

  return { sort, pageSize, filters, period: f.period?.[0] ?? DEFAULT_PERIOD }
}

export function requestFromSearch(search: Search): HistoryRequest {
  const { period, ...asked } = askedOf(search)

  return { ...asked, ...spanOf(period, new Date()) }
}

// The start is fixed when the period is chosen, so every load of the list is of the same one.
export function useHistoryRequest(search: Search) {
  const { period, ...asked } = askedOf(search)
  const span = useMemo(() => spanOf(period, new Date()), [period])

  return {
    period,
    filtered: Object.keys(asked.filters ?? {}).length > 0,
    request: { ...asked, ...span } satisfies HistoryRequest,
  }
}
