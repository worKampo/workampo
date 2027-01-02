import { LIST_SEARCH_MAX_LENGTH, type ListQuery } from '@workampo/protocol/list-query'
import {
  type ListConfig,
  type ListState,
  listStateFromSearch,
  listStateToQuery,
} from '@workampo/ui/data'
import {
  platformSettingsList,
  SETTING_AUDIENCES,
  SETTING_KEYS,
} from '#domain/companies/platform-settings/platform-settings-list'

export const SETTING_VIEWS = {
  all: {},
  general: { for: ['all'] },
  exceptions: { for: ['company', 'person', 'member'] },
} satisfies Record<string, Record<string, string[]>>

const optionsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

// The list with no texts, to read the address before the page draws. Any company is taken: which ones have an exception
// comes with the list.
const ADDRESS: ListConfig<never> = {
  spec: platformSettingsList,
  noun: { one: '', many: '', none: '' },
  rowId: () => '',
  columns: [],
  filters: [
    { id: 'key', label: '', options: optionsOf(SETTING_KEYS) },
    { id: 'for', label: '', options: optionsOf(SETTING_AUDIENCES) },
    { id: 'company', label: '', options: [], nameOf: (value) => value },
  ],
  views: Object.entries(SETTING_VIEWS).map(([id, set]) => ({ id, label: '', set })),
  startView: 'all',
}

// What the list asks the API for. A search longer than it takes is cut, not refused.
export function settingsQuery(state: ListState): ListQuery {
  const q = state.q.trim().slice(0, LIST_SEARCH_MAX_LENGTH)

  return listStateToQuery(ADDRESS, { ...state, q })
}

export const settingsQueryFromSearch = (search: Record<string, unknown>): ListQuery =>
  settingsQuery(listStateFromSearch(ADDRESS, search))
