// The one contract of the API's numbered lists: the defaults, the parse of the query, the params a client sends and the counts of a page.
// Pure TypeScript with no dependency, so the server and the clients import it alike.

export const LIST_PAGE = { page: 1, pageSize: 50, maxPageSize: 100 } as const

export const LIST_SEARCH_MAX_LENGTH = 100

export type FilterGroup = {
  options?: readonly string[]
  // A group of one choice: it always holds a value, this one when none is given.
  single?: { default: string }
}

export type ListSpec = {
  sortable: readonly string[]
  // `<col>` or `-<col>`, with the column in `sortable`.
  defaultSort: string
  search: boolean
  filters: Record<string, FilterGroup>
}

export type ListQuery = {
  page: number
  pageSize: number
  q: string
  sort: string
  filters: Record<string, string[]>
}

export type ListCounts = Record<string, Record<string, number>>

export type ListPage<Item> = { items: Item[]; total: number; counts: ListCounts }

export type RawListQuery = Record<string, string | string[] | undefined>

export type ParsedListQuery = { ok: true; query: ListQuery } | { ok: false; field: string }

const FILTER_PREFIX = 'f.'

export function defineList<const Spec extends ListSpec>(spec: Spec): Spec {
  if (spec.sortable.length === 0) throw new Error('A list needs at least one sortable column')
  if (!spec.sortable.includes(sortColumn(spec.defaultSort)))
    throw new Error(`The default sort ${spec.defaultSort} is not a sortable column`)
  for (const [group, { options, single }] of Object.entries(spec.filters)) {
    if (single && options && !options.includes(single.default))
      throw new Error(`The default of the group ${group} is not one of its options`)
  }
  return spec
}

function sortColumn(sort: string): string {
  return sort.startsWith('-') ? sort.slice(1) : sort
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)]
}

// Digits only: Number() would also take '', ' 1', '1e3' and '0x10'.
const POSITIVE_INTEGER = /^[1-9]\d*$/

export function parseListQuery(spec: ListSpec, raw: RawListQuery): ParsedListQuery {
  for (const key of Object.keys(raw)) {
    if (isContractKey(key) && Array.isArray(raw[key])) return { ok: false, field: key }
  }

  const page = raw.page === undefined ? LIST_PAGE.page : Number(raw.page)
  if (
    raw.page !== undefined &&
    !(POSITIVE_INTEGER.test(raw.page as string) && Number.isSafeInteger(page))
  )
    return { ok: false, field: 'page' }

  let pageSize: number = LIST_PAGE.pageSize
  if (raw.pageSize !== undefined) {
    if (!POSITIVE_INTEGER.test(raw.pageSize as string)) return { ok: false, field: 'pageSize' }
    pageSize = Math.min(Number(raw.pageSize), LIST_PAGE.maxPageSize)
  }

  const q = ((raw.q as string | undefined) ?? '').trim()
  if (q.length > LIST_SEARCH_MAX_LENGTH || (q !== '' && !spec.search))
    return { ok: false, field: 'q' }

  const sortRaw = raw.sort as string | undefined
  const sort = sortRaw === undefined || sortRaw === '' ? spec.defaultSort : sortRaw
  if (!spec.sortable.includes(sortColumn(sort)) || sortColumn(sort).startsWith('-'))
    return { ok: false, field: 'sort' }

  const filters: Record<string, string[]> = {}
  for (const key of Object.keys(raw)) {
    if (!key.startsWith(FILTER_PREFIX)) continue
    const group = key.slice(FILTER_PREFIX.length)
    const declared = Object.hasOwn(spec.filters, group) ? spec.filters[group] : undefined
    if (!declared) return { ok: false, field: key }
    const values = unique(
      ((raw[key] as string | undefined) ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter((value) => value !== ''),
    )
    if (declared.options && values.some((value) => !declared.options?.includes(value)))
      return { ok: false, field: key }
    if (declared.single && values.length > 1) return { ok: false, field: key }
    if (values.length > 0) filters[group] = values
  }

  return {
    ok: true,
    query: { page, pageSize, q, sort, filters: withSingleDefaults(spec, filters) },
  }
}

function isContractKey(key: string): boolean {
  return (
    key === 'page' ||
    key === 'pageSize' ||
    key === 'q' ||
    key === 'sort' ||
    key.startsWith(FILTER_PREFIX)
  )
}

// Only the groups with a value; a group of one choice always has its value.
function withSingleDefaults(
  spec: ListSpec,
  filters: Record<string, string[]>,
): Record<string, string[]> {
  const result: Record<string, string[]> = {}
  for (const [group, { single }] of Object.entries(spec.filters)) {
    const values = filters[group] ?? []
    if (values.length > 0) result[group] = values
    else if (single) result[group] = [single.default]
  }
  return result
}

export function resolveListQuery(spec: ListSpec, partial: Partial<ListQuery> = {}): ListQuery {
  const filters: Record<string, string[]> = {}
  for (const group of Object.keys(spec.filters)) {
    const values = unique(partial.filters?.[group] ?? [])
    if (values.length > 0) filters[group] = values
  }
  return {
    page: partial.page ?? LIST_PAGE.page,
    pageSize: Math.min(partial.pageSize ?? LIST_PAGE.pageSize, LIST_PAGE.maxPageSize),
    q: partial.q ?? '',
    sort: partial.sort || spec.defaultSort,
    filters: withSingleDefaults(spec, filters),
  }
}

// What a client sends: `page`, `pageSize` and `sort` always, `q` and each group only when set.
export function listQueryParams(query: ListQuery): Record<string, string> {
  const params: Record<string, string> = {
    page: String(query.page),
    pageSize: String(query.pageSize),
    sort: query.sort,
  }
  if (query.q !== '') params.q = query.q
  for (const [group, values] of Object.entries(query.filters)) {
    if (values.length > 0) params[`${FILTER_PREFIX}${group}`] = values.join(',')
  }
  return params
}

// Every declared option with its count, 0 when the rows hold none; a group without options keeps the values it got.
export function listCounts(
  spec: ListSpec,
  rowsByGroup: Record<string, readonly { value: string; count: number }[]>,
): ListCounts {
  const counts: ListCounts = {}
  for (const [group, { options }] of Object.entries(spec.filters)) {
    const rows = rowsByGroup[group] ?? []
    const byValue: Record<string, number> = {}
    if (options) {
      for (const option of options) byValue[option] = 0
      for (const { value, count } of rows) if (options.includes(value)) byValue[value] = count
    } else {
      for (const { value, count } of rows) byValue[value] = count
    }
    counts[group] = byValue
  }
  return counts
}
