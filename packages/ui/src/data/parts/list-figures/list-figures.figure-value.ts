import type { ListPage } from '@workampo/protocol/list-query'
import type { ListConfig, ListFigure } from '../../config/_shared/list-config'
import { effectiveFilters } from '../../state/list-state/list-state'

// The figure's own `value`, else the total for the whole, else the server's count of its one filter group.
export function figureValue<Row>(
  figure: ListFigure,
  data: ListPage<Row> | undefined,
): number | undefined {
  if (figure.value !== undefined) return figure.value
  if (!data) return undefined
  const groups = Object.entries(figure.set)
  if (groups.length === 0) return data.total
  const [only, ...rest] = groups
  if (!only || rest.length > 0) return undefined
  const [group, values] = only

  return values.reduce((sum, value) => sum + (data.counts[group]?.[value] ?? 0), 0)
}

function sameValues(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value) => b.includes(value))
}

// A figure is chosen while the filters are exactly its set: the whole figure (no filters) while there are none.
export function figureChosen<Row>(
  config: ListConfig<Row>,
  { figure, f }: { figure: ListFigure; f: Record<string, string[]> },
): boolean {
  const filters = effectiveFilters(config, f)
  // A single group's default is no filter in the state, so it is none in the figure either.
  const set = effectiveFilters(config, figure.set)
  const groups = Object.keys(set)

  return (
    groups.length === Object.keys(filters).length &&
    groups.every((group) => sameValues(set[group] ?? [], filters[group] ?? []))
  )
}
