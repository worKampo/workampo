import type { ListConfig } from '../../config/_shared/list-config'
import { lockedColumnIds } from '../../config/list-config-defaults/list-config-defaults'
import type { ListState } from '../../data-list/data-list.types'

function hiddenByDefault<Row>(config: ListConfig<Row>): string[] {
  const locked = lockedColumnIds(config.columns)
  return config.columns
    .filter((column) => column.hidden && !locked.has(column.id))
    .map((column) => column.id)
}

function copyFilters(f: Record<string, string[]>): Record<string, string[]> {
  return Object.fromEntries(Object.entries(f).map(([group, values]) => [group, [...values]]))
}

export function defaultListState<Row>(config: ListConfig<Row>): ListState {
  return {
    q: '',
    sort: config.spec.defaultSort,
    page: 1,
    pageSize: 50,
    f: copyFilters(config.start ?? {}),
    hidden: hiddenByDefault(config),
  }
}

export function nextSort(state: ListState, colId: string): ListState {
  const sorted = state.sort.replace(/^-/, '')
  const descending = state.sort.startsWith('-')
  const sort = sorted === colId && !descending ? `-${colId}` : colId
  return { ...state, sort, page: 1 }
}

export const withSearch = (state: ListState, q: string): ListState => ({ ...state, q, page: 1 })

export const withFilters = (state: ListState, f: Record<string, string[]>): ListState => ({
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

// «Personalizado» just chosen, with no day: it filters nothing yet.
export const EMPTY_RANGE = '..'

// The groups with values, a single group's default left out: what the filters amount to.
export function effectiveFilters<Row>(
  config: ListConfig<Row>,
  f: Record<string, string[]>,
): Record<string, string[]> {
  const result: Record<string, string[]> = {}
  for (const [group, values] of Object.entries(f)) {
    const single = config.filters?.find((candidate) => candidate.id === group)?.single
    const kept = single
      ? values.filter((value) => value !== single.def && value !== EMPTY_RANGE)
      : values
    if (kept.length > 0) result[group] = kept
  }
  return result
}

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value) => b.includes(value))
}

function sameFilters(a: Record<string, string[]>, b: Record<string, string[]>): boolean {
  const groups = Object.keys(a)
  return (
    sameSet(groups, Object.keys(b)) &&
    groups.every((group) => sameSet(a[group] ?? [], b[group] ?? []))
  )
}

export function isListEdited<Row>(config: ListConfig<Row>, state: ListState): boolean {
  const rest = defaultListState(config)
  return (
    state.q !== rest.q ||
    state.sort !== rest.sort ||
    state.pageSize !== rest.pageSize ||
    !sameSet(state.hidden, rest.hidden) ||
    !sameFilters(effectiveFilters(config, state.f), effectiveFilters(config, rest.f))
  )
}

export function activeFilterCount<Row>(
  config: ListConfig<Row>,
  f: Record<string, string[]>,
): number {
  const known = new Set(config.filters?.map((group) => group.id))
  return Object.entries(effectiveFilters(config, f))
    .filter(([group]) => known.has(group))
    .reduce((total, [, values]) => total + values.length, 0)
}
