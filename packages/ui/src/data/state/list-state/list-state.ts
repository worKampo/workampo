import {
  copyFilters,
  effectiveFilters,
  type FilterSet,
  sameFilters,
  sameSet,
} from '../../config/_shared/filter-sets'
import type { ListConfig, ListView } from '../../config/_shared/list-config'
import {
  lockedColumnIds,
  resolveListConfig,
} from '../../config/list-config-defaults/list-config-defaults'
import type { ListState } from '../../data-list/data-list.types'

function hiddenByDefault<Row>(config: ListConfig<Row>): string[] {
  const locked = lockedColumnIds(config.columns)
  return config.columns
    .filter((column) => column.hidden && !locked.has(column.id))
    .map((column) => column.id)
}

// A view as it is before anybody touches it: its filters, and everything else at the table's default. The state names
// its view only when it is not the home one.
export function viewState<Row>(config: ListConfig<Row>, view: ListView | undefined): ListState {
  const { start, startView } = resolveListConfig(config)

  return {
    ...(view && view.id !== startView && { view: view.id }),
    q: '',
    sort: config.spec.defaultSort,
    page: 1,
    pageSize: 50,
    f: copyFilters(view?.set ?? start ?? {}),
    hidden: hiddenByDefault(config),
  }
}

// How the list opens: its home view.
export const defaultListState = <Row>(config: ListConfig<Row>): ListState =>
  viewState(config, undefined)

// The view the state is in, the home one unless it names another; none on a list without views.
export function currentView<Row>(config: ListConfig<Row>, state: ListState): ListView | undefined {
  const { views, startView } = resolveListConfig(config)

  return (
    views?.find((view) => view.id === state.view) ?? views?.find((view) => view.id === startView)
  )
}

// What the state is compared with: its view, or how the list opens on a list without views.
export const restingState = <Row>(config: ListConfig<Row>, state: ListState): ListState =>
  viewState(config, currentView(config, state))

// The filters of the view the state is in: none on a list without views, even when it starts with some.
export const viewFilters = <Row>(config: ListConfig<Row>, state: ListState): FilterSet =>
  copyFilters(currentView(config, state)?.set ?? {})

// Whether the filters are not the view's any more.
export const filtersChanged = <Row>(config: ListConfig<Row>, state: ListState): boolean =>
  !sameFilters(config, state.f, viewFilters(config, state))

// Whether the views button says which view this is: always but on the home view as it is, with no filters of its own.
// A search alone leaves it as it is.
export function viewNamed<Row>(config: ListConfig<Row>, state: ListState): boolean {
  const rest = restingState(config, state)

  return (
    rest.view !== undefined ||
    activeFilterCount(config, rest.f) > 0 ||
    isListEdited(config, { ...state, q: '' })
  )
}

export function nextSort(state: ListState, colId: string): ListState {
  const sorted = state.sort.replace(/^-/, '')
  const descending = state.sort.startsWith('-')
  const sort = sorted === colId && !descending ? `-${colId}` : colId
  return { ...state, sort, page: 1 }
}

export const withSearch = (state: ListState, q: string): ListState => ({ ...state, q, page: 1 })

export const withFilters = (state: ListState, f: FilterSet): ListState => ({
  ...state,
  f,
  page: 1,
})

export const withPageSize = (state: ListState, pageSize: number): ListState => ({
  ...state,
  pageSize,
  page: 1,
})

export const withPage = (state: ListState, page: number): ListState => ({ ...state, page })

// biome-ignore lint/complexity/useMaxParams: the config, the state and the column read as one call.
export function toggleColumn<Row>(
  config: ListConfig<Row>,
  state: ListState,
  id: string,
): ListState {
  const known = config.columns.some((column) => column.id === id)
  if (!known || lockedColumnIds(config.columns).has(id)) return state
  const hidden = state.hidden.includes(id)
    ? state.hidden.filter((hiddenId) => hiddenId !== id)
    : [...state.hidden, id]
  return { ...state, hidden }
}

export function isListEdited<Row>(config: ListConfig<Row>, state: ListState): boolean {
  const rest = restingState(config, state)
  return (
    state.q !== rest.q ||
    state.sort !== rest.sort ||
    state.pageSize !== rest.pageSize ||
    !sameSet(state.hidden, rest.hidden) ||
    !sameFilters(config, state.f, rest.f)
  )
}

export function activeFilterCount<Row>(config: ListConfig<Row>, f: FilterSet): number {
  const known = new Set(config.filters?.map((group) => group.id))
  return Object.entries(effectiveFilters(config, f))
    .filter(([group]) => known.has(group))
    .reduce((total, [, values]) => total + values.length, 0)
}
