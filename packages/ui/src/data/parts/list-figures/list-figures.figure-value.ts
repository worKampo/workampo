import type { ListPage } from '@workampo/protocol/list-query'
import { sameFilters } from '../../config/_shared/filter-sets'
import type { ListConfig, ListFigure } from '../../config/_shared/list-config'
import type { ListState } from '../../data-list/data-list.types'
import { currentView, filtersChanged } from '../../state/list-state/list-state'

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

// A figure is chosen while its view is the current one, with its filters; on a list without views, while the filters are
// exactly its set.
export function figureChosen<Row>(
  config: ListConfig<Row>,
  { figure, state }: { figure: ListFigure; state: ListState },
): boolean {
  const view = currentView(config, state)
  if (view) return view.id === figure.id && !filtersChanged(config, state)

  return sameFilters(config, figure.set, state.f)
}
