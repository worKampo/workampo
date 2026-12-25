import type { ListCounts } from '@workampo/protocol/list-query'
import { effectiveFilters } from '../../config/_shared/filter-sets'
import type { ListView, ResolvedListConfig } from '../../config/_shared/list-config'
import type { ListState } from '../../data-list/data-list.types'
import { figureValue } from '../../parts/list-figures/list-figures.figure-value'

// The number beside a view: its own `value`, its card's when it is a figure, else what the server's answer tells of it.
// What the answer does not tell (two groups at once, a list narrowed by something else, all the rows of a list read by
// cursor) says nothing, never a wrong number.
export function viewCount<Row>(
  config: ResolvedListConfig<Row>,
  {
    view,
    state,
    counts,
    total,
  }: {
    view: ListView
    state: ListState
    counts?: ListCounts | undefined
    total?: number | undefined
  },
): number | undefined {
  if (view.value !== undefined) return view.value
  if (total === undefined) return undefined
  if (view.fig === undefined) {
    const groups = Object.keys(view.set)
    const narrowed =
      state.q !== '' ||
      Object.keys(effectiveFilters(config, state.f)).some((group) => !groups.includes(group))
    const byCursor = config.pager !== false && config.pager.more === true
    const untold = groups.length === 0 ? byCursor : groups.some((group) => !counts?.[group])
    if (narrowed || untold) return undefined
  }

  return figureValue(view, { items: [], total, counts: counts ?? {} })
}
