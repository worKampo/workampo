import { effectiveFilters, sameSet } from '../../config/_shared/filter-sets'
import type { ListConfig } from '../../config/_shared/list-config'
import { lockedColumnIds } from '../../config/list-config-defaults/list-config-defaults'
import type { ListState } from '../../data-list/data-list.types'
import { defaultListState, restingState } from '../list-state/list-state'

const PAGE_SIZES = [25, 50, 100]
const POSITIVE_INTEGER = /^[1-9]\d*$/
const FILTER_PREFIX = 'f.'

// A value is the page's own text (a kind of unit somebody wrote): its commas are not the list's.
const written = (value: string) => value.replaceAll('%', '%25').replaceAll(',', '%2C')
const read = (value: string) => value.replaceAll('%2C', ',').replaceAll('%25', '%')

// `view` only away from the home view, and the rest only where it is not the view's.
export function listStateToSearch<Row>(
  config: ListConfig<Row>,
  state: ListState,
): Record<string, string> {
  const rest = restingState(config, state)
  const search: Record<string, string> = {}
  if (rest.view !== undefined) search.view = rest.view
  if (state.q !== '') search.q = state.q
  if (state.sort !== rest.sort) search.sort = state.sort
  if (state.page !== 1) search.page = String(state.page)
  if (state.pageSize !== rest.pageSize) search.pageSize = String(state.pageSize)
  if (!sameSet(state.hidden, rest.hidden)) {
    search.cols = config.columns
      .filter((column) => !state.hidden.includes(column.id))
      .map((column) => column.id)
      .join(',')
  }

  const chosen = effectiveFilters(config, state.f)
  const started = effectiveFilters(config, rest.f)
  for (const group of config.filters ?? []) {
    const values = chosen[group.id] ?? []
    const sameAsStart = sameSet(values, started[group.id] ?? [])
    if (values.length > 0 && !sameAsStart)
      search[`${FILTER_PREFIX}${group.id}`] = values.map(written).join(',')
    // The person cleared what the view filters by: an empty value tells it from «not in the URL».
    else if (values.length === 0 && !sameAsStart) search[`${FILTER_PREFIX}${group.id}`] = ''
  }
  return search
}

function text(search: Record<string, unknown>, key: string): string | undefined {
  const value = search[key]
  // The router reads a number typed in the address (`?pageSize=100`) as a number.
  if (typeof value === 'number') return String(value)

  return typeof value === 'string' ? value : undefined
}

function readColumns<Row>(
  config: ListConfig<Row>,
  { state, cols }: { state: ListState; cols: string },
): ListState {
  const shown = cols.split(',').filter((id) => config.columns.some((column) => column.id === id))
  if (shown.length === 0) return state
  const locked = lockedColumnIds(config.columns)
  const hidden = config.columns
    .filter((column) => !shown.includes(column.id) && !locked.has(column.id))
    .map((column) => column.id)
  return { ...state, hidden }
}

function readFilters<Row>(
  config: ListConfig<Row>,
  { state, search }: { state: ListState; search: Record<string, unknown> },
): ListState {
  const f = { ...state.f }
  for (const group of config.filters ?? []) {
    const raw = text(search, `${FILTER_PREFIX}${group.id}`)
    if (raw === undefined) continue
    if (raw === '') {
      delete f[group.id]
      continue
    }
    const offered = new Set(group.options.map((option) => option.value))
    const values = [...new Set(raw.split(',').map(read))].filter(
      (value) => offered.has(value) || (value !== '' && group.nameOf?.(value) !== undefined),
    )
    const first = values[0]
    if (first === undefined) continue
    f[group.id] = group.single ? [first] : values.slice(0, group.max?.values)
  }
  return { ...state, f }
}

export function listStateFromSearch<Row>(
  config: ListConfig<Row>,
  search: Record<string, unknown>,
): ListState {
  // An unknown view, or one the person can not see, is the home one.
  const asked = text(search, 'view')
  let state = restingState(config, { ...defaultListState(config), ...(asked && { view: asked }) })
  const q = text(search, 'q')
  if (q !== undefined) state = { ...state, q }

  const sort = text(search, 'sort')
  if (sort !== undefined && config.spec.sortable.includes(sort.replace(/^-/, '')))
    state = { ...state, sort }

  const page = text(search, 'page')
  if (page !== undefined && POSITIVE_INTEGER.test(page) && Number.isSafeInteger(Number(page)))
    state = { ...state, page: Number(page) }

  const pageSize = Number(text(search, 'pageSize'))
  if (PAGE_SIZES.includes(pageSize)) state = { ...state, pageSize }

  const cols = text(search, 'cols')
  if (cols !== undefined) state = readColumns(config, { state, cols })
  return readFilters(config, { state, search })
}
