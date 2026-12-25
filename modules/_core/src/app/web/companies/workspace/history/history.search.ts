import { type ListConfig, type ListView, listStateFromSearch } from '@workampo/ui/data'
import { useMemo } from 'react'
import type { HistoryFilter, HistoryRequest } from '#app/use-cases/companies/_api/history.api'
import { historyList, MAX_FILTER_VALUES } from '#domain/companies/history/_shared/history-list'
import { withSavedViews } from '../_shared/saved-views/saved-views.hook'
import { DEFAULT_PERIOD, PERIODS, rangeOf, spanOf } from './history.period'

type Search = Record<string, unknown>
// The address and the person's views, one of which it may name.
type Asked = { search: Search; views: ListView[] }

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
    ...FILTERS.map((id) => ({
      id,
      label: '',
      options: [],
      max: { values: MAX_FILTER_VALUES, text: '' },
      nameOf: (value: string) => value,
    })),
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
function askedOf({ search, views }: Asked) {
  const config = withSavedViews(ADDRESS, views)
  const { sort, pageSize, f } = listStateFromSearch(config, historySearch(search))
  const filters: HistoryRequest['filters'] = {}
  for (const id of FILTERS) if (f[id]) filters[id] = f[id]

  return { sort, pageSize, filters, period: f.period?.[0] ?? DEFAULT_PERIOD }
}

export function requestFromSearch(from: Asked): HistoryRequest {
  const { period, ...asked } = askedOf(from)

  return { ...asked, ...spanOf(period, new Date()) }
}

// The start is fixed for each list asked for, so every load of it is of the same one, and another list, of another day
// perhaps, has its own.
export function useHistoryRequest(from: Asked) {
  const { period, ...asked } = askedOf(from)
  const list = JSON.stringify([period, asked])
  const span = useMemo(() => spanOf(period, new Date()), [list, period])

  return {
    period,
    filtered: Object.keys(asked.filters ?? {}).length > 0,
    request: { ...asked, ...span } satisfies HistoryRequest,
  }
}
