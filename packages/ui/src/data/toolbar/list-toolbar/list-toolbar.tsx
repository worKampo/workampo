import type { ListCounts } from '@workampo/protocol/list-query'
import { cx } from '../../../_shared/cx'
import { useWide } from '../../../_shared/use-wide'
import { Segmented } from '../../../forms/forms'
import type { ListConfig } from '../../config/_shared/list-config'
import { resolveListConfig } from '../../config/list-config-defaults/list-config-defaults'
import type { DataListLabels, ListState, SavedViewActions } from '../../data-list/data-list.types'
import { FilterButton } from '../../filters/filter-button/filter-button'
import { viewNamed } from '../../state/list-state/list-state'
import { ListSearch } from '../list-search/list-search'
import { hasTableMenu, TableMenu, tableMenuItems } from '../table-menu/table-menu'
import { ViewsButton } from '../views-button/views-button'

export type ListToolbarProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  // The server's counts, for the filters panel and, with the total, for the number of each view.
  counts?: ListCounts | undefined
  total?: number | undefined
  // The chosen mode (default the first) and its change: a mode draws the same rows, it changes no state.
  mode?: string | undefined
  onModeChange?: ((id: string) => void) | undefined
  draftTotal?: ((f: Record<string, string[]>) => number | undefined) | undefined
  savedViews?: SavedViewActions | undefined
}

// docs/design/patterns.md, Lists, Toolbar: the search, the modes, the Filters button, the views button and the table menu, in
// that order, wrapping, with no background or border of its own. A part the list does not have is left out; with none, nothing.
// It does not stick; it sits above the band the stuck bulk bar and head paint, so the band never covers the search.
export function ListToolbar<Row>(props: ListToolbarProps<Row>) {
  const { config, state, onStateChange, labels, counts, total, mode, onModeChange, draftTotal } =
    props
  const wide = useWide()
  const modes = config.modes
  const filters = (config.filters?.length ?? 0) > 0
  const active = mode ?? modes?.items[0]?.id
  const menu = hasTableMenu(tableMenuItems(config, { state, wide, mode: active }))
  const resolved = resolveListConfig(config)
  const views = resolved.viewsOn
  // The views button takes the menu to the end with it, except on a phone when its name has a line of its own.
  const alone = views ? viewNamed(resolved, state) && 'max-sm:ms-auto' : 'ms-auto'
  if (!config.search && !modes && !filters && !views && !menu) return null
  const controlled = { config, state, onStateChange, labels }

  return (
    <div className="relative z-5 flex flex-wrap items-center gap-2">
      <ListSearch {...controlled} />
      {modes && (
        <Segmented
          label={modes.label}
          options={modes.items.map((item) => ({
            value: item.id,
            name: item.label,
            label: item.label,
          }))}
          value={active ?? ''}
          onValueChange={(id) => onModeChange?.(id)}
        />
      )}
      {filters && <FilterButton {...controlled} counts={counts} draftTotal={draftTotal} />}
      {views && (
        <ViewsButton {...controlled} counts={counts} total={total} actions={props.savedViews} />
      )}
      {menu && (
        <div className={cx(alone)}>
          <TableMenu {...controlled} mode={active} />
        </div>
      )}
    </div>
  )
}
