import { LIST_SEARCH_MAX_LENGTH, type ListQuery } from '@workampo/protocol/list-query'
import {
  type ListConfig,
  type ListState,
  listStateFromSearch,
  listStateToQuery,
} from '@workampo/ui/data'
import { allUsersList, USER_COMPANIES, USER_LANGUAGES } from '#domain/access/all-users-list'

// The views, which are the figures too.
export const USER_VIEWS = {
  asking: { asks: ['more'] },
  all: {},
} satisfies Record<string, Record<string, string[]>>

const optionsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

// The list with no texts, to read the address before the page draws. Any company is taken: which ones there are comes
// with the list.
const ADDRESS: ListConfig<never> = {
  spec: allUsersList,
  noun: { one: '', many: '', none: '' },
  rowId: () => '',
  columns: [],
  filters: [
    { id: 'company', label: '', options: [], nameOf: (value) => value },
    { id: 'companies', label: '', options: optionsOf(USER_COMPANIES) },
    { id: 'language', label: '', options: optionsOf(USER_LANGUAGES) },
    { id: 'asks', label: '', options: optionsOf(['more']) },
  ],
  views: Object.entries(USER_VIEWS).map(([id, set]) => ({ id, label: '', set })),
  startView: 'all',
}

// What the list asks the API for. A search longer than it takes is cut, not refused.
export function usersQuery(state: ListState): ListQuery {
  const q = state.q.trim().slice(0, LIST_SEARCH_MAX_LENGTH)

  return listStateToQuery(ADDRESS, { ...state, q })
}

export const usersQueryFromSearch = (search: Record<string, unknown>): ListQuery =>
  usersQuery(listStateFromSearch(ADDRESS, search))
