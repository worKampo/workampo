import { LIST_SEARCH_MAX_LENGTH, type ListQuery } from '@workampo/protocol/list-query'
import {
  type ListConfig,
  type ListState,
  type ListView,
  listStateFromSearch,
  listStateToQuery,
} from '@workampo/ui/data'
import { MEMBER_ROLES, MEMBER_STATES, membersList } from '#domain/companies/members-list'
import { withSavedViews } from '../_shared/saved-views/saved-views.hook'

// The views everybody has, which are the figures too.
export const TEAM_VIEWS = {
  all: {},
  managers: { role: ['owner', 'admin'] },
  invited: { state: ['invited'] },
  active: { state: ['active'] },
} satisfies Record<string, Record<string, string[]>>

// Any unit is good here: which ones the page has a name for is not known until it draws.
const ADDRESS: ListConfig<never> = {
  spec: membersList,
  noun: { one: '', many: '', none: '' },
  rowId: () => '',
  columns: [],
  filters: [
    { id: 'role', label: '', options: MEMBER_ROLES.map((value) => ({ value, label: value })) },
    { id: 'state', label: '', options: MEMBER_STATES.map((value) => ({ value, label: value })) },
    { id: 'unit', label: '', options: [], nameOf: (value) => value },
  ],
  views: Object.entries(TEAM_VIEWS).map(([id, set]) => ({ id, label: '', set })),
  startView: 'all',
}

// What the list asks the API for. A search longer than it takes is cut, not refused.
export function teamQuery(state: ListState): ListQuery {
  const q = state.q.trim().slice(0, LIST_SEARCH_MAX_LENGTH)

  return listStateToQuery(ADDRESS, { ...state, q })
}

// The same from the address, before the page draws.
export const teamQueryFromSearch = ({
  search,
  views,
}: {
  search: Record<string, unknown>
  views: ListView[]
}): ListQuery => teamQuery(listStateFromSearch(withSavedViews(ADDRESS, views), search))
