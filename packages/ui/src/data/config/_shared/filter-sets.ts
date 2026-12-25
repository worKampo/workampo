import type { ListConfig, ListFilterGroup } from './list-config'

// A set of filters: each group to its values, as the state, a view and a figure hold them.
export type FilterSet = Record<string, string[]>

// «Personalizado» just chosen, with no day: it filters nothing yet.
export const EMPTY_RANGE = '..'

export function copyFilters(f: FilterSet): FilterSet {
  return Object.fromEntries(Object.entries(f).map(([group, values]) => [group, [...values]]))
}

// Of the values an address or a saved view brings, the ones the group has: its options and what it can name, as many as
// it takes.
export function knownValues<Row>(group: ListFilterGroup<Row>, values: readonly string[]): string[] {
  const offered = new Set(group.options.map((option) => option.value))
  const known = [...new Set(values)].filter(
    (value) => offered.has(value) || (value !== '' && group.nameOf?.(value) !== undefined),
  )

  return known.slice(0, group.single ? 1 : group.max?.values)
}

// The groups with values, a single group's default left out: what the filters amount to.
export function effectiveFilters<Row>(
  config: Pick<ListConfig<Row>, 'filters'>,
  f: FilterSet,
): FilterSet {
  const result: FilterSet = {}
  for (const [group, values] of Object.entries(f)) {
    const single = config.filters?.find((candidate) => candidate.id === group)?.single
    const kept = single
      ? values.filter((value) => value !== single.def && value !== EMPTY_RANGE)
      : values
    if (kept.length > 0) result[group] = kept
  }
  return result
}

export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value) => b.includes(value))
}

// Whether two sets filter the same, whatever the order of their groups and values.
// biome-ignore lint/complexity/useMaxParams: the config and the two sets read as one call.
export function sameFilters<Row>(
  config: Pick<ListConfig<Row>, 'filters'>,
  a: FilterSet,
  b: FilterSet,
): boolean {
  const [one, other] = [effectiveFilters(config, a), effectiveFilters(config, b)]
  const groups = Object.keys(one)
  return (
    sameSet(groups, Object.keys(other)) &&
    groups.every((group) => sameSet(one[group] ?? [], other[group] ?? []))
  )
}
