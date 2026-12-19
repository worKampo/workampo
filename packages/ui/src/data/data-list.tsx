import { useCallback, useRef, useState } from 'react'
import { usePageWidth } from '../layout/layout'
import { resolveListConfig } from './config/list-config-defaults'
import type { DataListProps, ListState } from './data-list.types'
import { BulkBar } from './parts/bulk-bar'
import { ListEmpty } from './parts/list-empty'
import { ListFigures } from './parts/list-figures'
import { ListPager } from './parts/list-pager'
import { DataTable } from './table/data-table'
import { visibleColumns } from './table/table-rows'
import { ListToolbar } from './toolbar/list-toolbar'

// The selection column's width (`w-10`), part of what the page asks for.
const SELECT_WIDTH = 40

// The bulk bar's frame: the top of the table's, stuck 8 px below the top with a band of the page's colour above.
const BAR =
  'sticky top-2 z-4 overflow-clip rounded-t-lg border border-b-0 border-border bg-surface shadow-(--shadow-bulk-band)'

// What asks the server again: a change of any of these puts every row back and clears the selection.
const queryKeyOf = ({ q, sort, page, pageSize, f }: ListState) =>
  JSON.stringify([q, sort, page, pageSize, f])

// docs/design/patterns.md, Lists: every table of the product. Figures, then one block 8 px apart: toolbar, bulk bar,
// table or cards, no results, pager. The page owns the state and the server's page; this draws them and returns the
// next state. It holds the selection, which the next query clears, and asks the app shell for its columns' width.
// While `data` is undefined (loading, or a failed request) it draws the toolbar and an empty table: the page owns
// the skeleton and the error state, since only it knows what it is waiting for.
export function DataList<Row>(props: DataListProps<Row>) {
  const { state, onStateChange, data, labels, figuresOpen = false, kept, removing } = props
  const config = resolveListConfig(props.config)
  const [ownMode, setOwnMode] = useState(config.modes?.items[0]?.id)
  const mode = props.mode ?? ownMode
  const queryKey = queryKeyOf(state)
  const [chosen, setChosen] = useState({ key: queryKey, ids: config.select?.start ?? [] })
  const selected = chosen.key === queryKey ? chosen.ids : []
  const select = (ids: string[]) => setChosen({ key: queryKey, ids })
  // An action that clears the selection empties the bar under the focus: it moves to the table's first checkbox
  // («Seleccionar todos» over a table), never to the body.
  const tableRef = useRef<HTMLDivElement>(null)
  const restoreFocus = useCallback(() => {
    tableRef.current?.querySelector<HTMLElement>('input[type="checkbox"]')?.focus()
  }, [])
  const columns = visibleColumns(config, state).reduce((sum, column) => sum + column.width, 0)
  const width = columns + (config.select ? SELECT_WIDTH : 0)
  usePageWidth(config.main ? width : null)

  const controlled = { config, state, onStateChange, labels }
  const rows = data?.items ?? []
  const empty = data !== undefined && rows.length === 0
  const bar = selected.length > 0 && config.select !== undefined
  const table = (
    <DataTable
      {...controlled}
      rows={rows}
      mode={mode}
      selected={selected}
      onSelectedChange={select}
      kept={kept}
      holdFlash={props.holdFlash}
      removing={removing}
      underBar={bar}
    />
  )
  // Over a table the bulk bar is the top of its frame and the table's head sticks right under it. The table keeps its
  // place in the tree with or without the bar, so choosing the first row does not remount it (nor drop the focus of its checkbox); the bar stays mounted
  // empty, to give the focus back when an action clears it.
  const body = (
    <div className="flex flex-col">
      <div className={bar ? BAR : undefined}>
        <BulkBar
          config={config}
          labels={labels}
          selected={selected}
          onSelectedChange={select}
          onRestoreFocus={restoreFocus}
        />
      </div>
      <div ref={tableRef}>{table}</div>
    </div>
  )

  return (
    // The 24 px under the figures is inside them, so it folds with them.
    <div className="flex flex-col">
      <ListFigures {...controlled} data={data} open={figuresOpen} />
      <div className="flex flex-col gap-2">
        <ListToolbar
          {...controlled}
          counts={data?.counts}
          mode={mode}
          onModeChange={(id) => {
            setOwnMode(id)
            props.onModeChange?.(id)
          }}
          draftTotal={props.draftTotal}
        />
        {empty ? <ListEmpty {...controlled} /> : body}
        {data && !empty && <ListPager {...controlled} total={data.total} />}
      </div>
    </div>
  )
}
