import { Button } from '../../../actions/button/button'
import type { ListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { effectiveFilters } from '../../state/list-state/list-state'

export type ListEmptyProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
}

// «No results»: a button that says what it undoes, the search, the filters or both. A single group's default is no filter.
function undoOf({
  state,
  labels,
  searching,
  filtering,
}: {
  state: ListState
  labels: DataListLabels
  searching: boolean
  filtering: boolean
}): { label: string; next: ListState } | undefined {
  if (searching && filtering) {
    return { label: labels.clearSearchAndFilters, next: { ...state, q: '', f: {}, page: 1 } }
  }
  if (searching) return { label: labels.clearSearch, next: { ...state, q: '', page: 1 } }
  if (filtering) return { label: labels.clearFiltersEmpty, next: { ...state, f: {}, page: 1 } }

  return undefined
}

export function ListEmpty<Row>({ config, state, onStateChange, labels }: ListEmptyProps<Row>) {
  const searching = state.q !== ''
  const kept = new Set(
    config.filters?.filter((group) => group.keepWhenEmpty).map((group) => group.id),
  )
  const filtering = Object.keys(effectiveFilters(config, state.f)).some((id) => !kept.has(id))
  const undo = undoOf({ state, labels, searching, filtering })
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
