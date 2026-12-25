import { Button } from '../../../actions/button/button'
import { effectiveFilters, type FilterSet, sameFilters } from '../../config/_shared/filter-sets'
import type { ListConfig } from '../../config/_shared/list-config'
import { resolveListConfig } from '../../config/list-config-defaults/list-config-defaults'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import {
  currentView,
  defaultListState,
  restingState,
  viewFilters,
} from '../../state/list-state/list-state'

export type ListEmptyProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
}

type Undo = { label: string; next: ListState }

// «No results»: a button that says what it undoes, the search, the changed filters or both, and leaves the view as it
// is defined; with nothing to undo, the way to the home view. A single group's default is no filter.
function undoOf<Row>({
  config,
  state,
  labels,
}: Omit<ListEmptyProps<Row>, 'onStateChange'>): Undo | undefined {
  const own = viewFilters(config, state)
  const kept = restingState(config, state).q
  const viewHasFilters = Object.keys(effectiveFilters(config, own)).length > 0
  const wide = config.filters?.filter((group) => group.keepWhenEmpty).map((group) => group.id)
  const offered = (f: FilterSet) =>
    Object.fromEntries(Object.entries(f).filter(([group]) => !wide?.includes(group)))
  const filtering = !sameFilters(config, offered(state.f), offered(own))
  // The search a saved view keeps is the view's, not one to undo: another one goes back to it.
  const searching = state.q !== '' && state.q !== kept
  const undone = { ...state, q: searching ? kept : state.q, page: 1 }
  if (searching && filtering) {
    const label =
      viewHasFilters || kept !== '' ? labels.clearSearchBackToView : labels.clearSearchAndFilters

    return { label, next: { ...undone, f: own } }
  }
  if (searching)
    return { label: kept === '' ? labels.clearSearch : labels.clearSearchBackToView, next: undone }
  if (filtering) {
    const label = viewHasFilters ? labels.backToViewFilters : labels.clearFiltersEmpty

    return { label, next: { ...undone, f: own } }
  }
  const { views, startView } = resolveListConfig(config)
  const home = views?.find((view) => view.id === startView)
  if (!home || currentView(config, state)?.id === home.id) return undefined

  return { label: labels.seeView(home.label), next: defaultListState(config) }
}

export function ListEmpty<Row>({ config, state, onStateChange, labels }: ListEmptyProps<Row>) {
  const undo = undoOf({ config, state, labels })
  // A list by cursor with nothing to undo can still reach further («Ampliar a 90 días»).
  const further = !undo && config.pager ? config.pager.end?.action : undefined

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-hard bg-surface px-4 py-14 text-center">
      <span aria-hidden="true" className="scale-150 text-text-2">
        {DataIcons.search}
      </span>
      <h2 className="text-lg font-semibold text-text">{config.noun.none}</h2>
      <p className="max-w-sm text-text-2">{config.emptyText ?? labels.emptyText}</p>
      {undo && (
        <Button variant="secondary" onClick={() => onStateChange(undo.next)}>
          {undo.label}
        </Button>
      )}
      {further && (
        <Button variant="secondary" onClick={further.act}>
          {further.label}
        </Button>
      )}
    </div>
  )
}
