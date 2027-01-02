import { cx } from '../../../_shared/cx'
import { useWide } from '../../../_shared/use-wide'
import type { ListConfig } from '../../config/_shared/list-config'
import { resolveListConfig } from '../../config/list-config-defaults/list-config-defaults'
import type { DataListLabels, KeptRows, ListState } from '../../data-list/data-list.types'
import { TreeList } from '../../tree/tree-list/tree-list'
import { TableRow } from '../_shared/table-row'
import { buildLines, rowOpener, useClosedBranches, visibleColumns } from '../_shared/table-rows'
import { TableCards } from './data-table.table-cards'
import { TableHead } from './data-table.table-head'

export type DataTableProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  // The page's rows, as the server returned them.
  rows: Row[]
  mode?: string | undefined
  selected?: string[] | undefined
  onSelectedChange?: ((ids: string[]) => void) | undefined
  kept?: KeptRows | undefined
  // A record's drawer is open: the flash waits.
  holdFlash?: boolean | undefined
  removing?: string[] | undefined
  // A click on a row or card, not on a control inside it, opens its record.
  onRowOpen?: ((row: Row) => void) | undefined
  // The row whose record is open: it stays marked.
  openId?: string | undefined
  // The table's accessible name; the list's plural noun by default.
  label?: string | undefined
  // The bulk bar is drawn on top: the frame gives it its top edge and the head sticks under it.
  underBar?: boolean | undefined
}

// The rows of a list: a table on desktop, cards on touch. It never sorts or selects by itself: the page owns both.
export function DataTable<Row>(props: DataTableProps<Row>) {
  const { state, onStateChange, labels, rows, mode, kept, holdFlash = false, removing = [] } = props
  const underBar = props.underBar ?? false
  const label = props.label ?? props.config.noun.many
  const config = resolveListConfig(props.config)
  const wide = useWide()
  const tree = mode === 'tree' && config.tree !== undefined
  const { closed, toggle: toggleBranch } = useClosedBranches(
    `${state.q}|${JSON.stringify(state.f)}`,
  )
  const lines = buildLines({ config, state, rows, tree, kept, closed })
  const columns = visibleColumns(config, state)
  const chosen = props.selected ?? []
  const select = config.select ? chosen : undefined
  const change = props.onSelectedChange ?? (() => {})
  const pageIds = lines.map((line) => line.id)
  const onPage = pageIds.filter((id) => chosen.includes(id))
  const all = pageIds.length > 0 && onPage.length === pageIds.length
  const some = onPage.length > 0 ? ('indeterminate' as const) : false
  const headerState = all ? true : some
  const toggle = (id: string, checked: boolean) =>
    change(checked ? [...chosen, id] : chosen.filter((other) => other !== id))

  if (tree && config.tree?.row)
    return (
      <TreeList
        config={config}
        lines={lines}
        labels={labels}
        selected={select}
        onToggle={toggle}
        flash={!holdFlash}
        removing={removing}
        underBar={underBar}
        label={props.label ?? config.tree.label ?? label}
        query={state.q}
        onBranch={toggleBranch}
        onRowOpen={props.onRowOpen}
      />
    )

  // A short list has no head to sort by nor room for columns: cards at every width.
  if (!wide || config.limit !== undefined)
    return (
      <TableCards
        config={config}
        lines={lines}
        labels={labels}
        selected={select}
        onToggle={toggle}
        flash={!holdFlash}
        removing={removing}
        underBar={underBar}
        label={label}
        onBranch={tree ? toggleBranch : undefined}
        query={state.q}
        onRowOpen={props.onRowOpen}
        openId={props.openId}
      />
    )

  return (
    // The head draws the frame's top line, so the frame clips the head's band while it is not stuck.
    <div
      className={cx(
        'overflow-clip rounded-lg border border-t-0 border-border bg-surface',
        underBar && 'rounded-t-none',
      )}
    >
      <table aria-label={label} className="w-full table-fixed border-separate border-spacing-0">
        <TableHead
          columns={columns}
          state={state}
          onStateChange={onStateChange}
          labels={labels}
          sortable={!tree}
          underBar={underBar}
          actions={config.actions?.label}
          select={
            select && {
              checked: headerState,
              tip: chosen.length > 0 ? labels.clearSelection : labels.selectAll,
              onChange: () =>
                change(
                  onPage.length > 0
                    ? chosen.filter((id) => !pageIds.includes(id))
                    : [...chosen, ...pageIds],
                ),
            }
          }
        />
        <tbody>
          {lines.map((line) => (
            <TableRow
              key={line.id}
              line={line}
              columns={columns}
              labels={labels}
              name={config.rowName?.(line.row) ?? line.id}
              query={state.q}
              selected={select?.includes(line.id)}
              onSelect={(checked) => toggle(line.id, checked)}
              open={line.id === props.openId}
              flash={!holdFlash}
              removing={removing.includes(line.id)}
              reference={config.reference?.(line.row) === true}
              actions={config.actions?.cell}
              onOpen={
                config.reference?.(line.row) ? undefined : rowOpener(line.row, props.onRowOpen)
              }
              onToggle={tree ? () => toggleBranch(line.id) : undefined}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
