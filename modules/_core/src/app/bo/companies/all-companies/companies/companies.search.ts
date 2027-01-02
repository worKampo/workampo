import { LIST_SEARCH_MAX_LENGTH, type ListQuery } from '@workampo/protocol/list-query'
import {
  type ListConfig,
  type ListState,
  listStateFromSearch,
  listStateToQuery,
} from '@workampo/ui/data'
import {
  allCompaniesList,
  COMPANY_SIZES,
  COMPANY_STATES,
} from '#domain/companies/all-companies-list'

// The views, which are the figures too.
export const COMPANY_VIEWS = {
  asking: { asks: ['more'] },
  new: { created: ['week'] },
  active: { state: ['active'] },
  all: {},
} satisfies Record<string, Record<string, string[]>>

const optionsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

// The list with no texts, to read the address before the page draws.
const ADDRESS: ListConfig<never> = {
  spec: allCompaniesList,
  noun: { one: '', many: '', none: '' },
  rowId: () => '',
  columns: [],
  filters: [
    { id: 'state', label: '', options: optionsOf(COMPANY_STATES) },
    { id: 'created', label: '', options: optionsOf(['week']) },
    { id: 'people', label: '', options: optionsOf(COMPANY_SIZES) },
    { id: 'asks', label: '', options: optionsOf(['more']) },
  ],
  views: Object.entries(COMPANY_VIEWS).map(([id, set]) => ({ id, label: '', set })),
  startView: 'all',
}

// What the list asks the API for. A search longer than it takes is cut, not refused.
export function companiesQuery(state: ListState): ListQuery {
  const q = state.q.trim().slice(0, LIST_SEARCH_MAX_LENGTH)

  return listStateToQuery(ADDRESS, { ...state, q })
}

export const companiesQueryFromSearch = (search: Record<string, unknown>): ListQuery =>
  companiesQuery(listStateFromSearch(ADDRESS, search))
