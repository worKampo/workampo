import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cx } from '../../_shared/cx'
import { usePageWidth } from '../../layout/layout'
import { resolveListConfig } from '../config/list-config-defaults/list-config-defaults'
import { BulkBar } from '../parts/bulk-bar/bulk-bar'
import { ListEmpty } from '../parts/list-empty/list-empty'
import { ListFigures } from '../parts/list-figures/list-figures'
import { ListMore } from '../parts/list-more/list-more'
import { countOf, ListPager } from '../parts/list-pager/list-pager'
import { countMatches, visibleColumns } from '../table/_shared/table-rows'
import { DataTable } from '../table/data-table/data-table'
import { ListToolbar } from '../toolbar/list-toolbar/list-toolbar'
import type { DataListProps, ListState } from './data-list.types'

// The widths of the selection column (`w-10`) and the actions one (`w-14`), part of what the page asks for.
const WIDTH = { select: 40, actions: 56 }

// The bulk bar's frame: the top of the table's, stuck 8 px below the top with a band of the page's colour above.
const BAR =
  'sticky top-2 z-4 overflow-clip rounded-t-lg border border-b-0 border-border bg-surface shadow-(--shadow-bulk-band)'

// The rows of the query before: dimmed in one step, only when the wait is felt (docs/design/patterns.md, loading).
const BUSY = 'opacity-60 transition-opacity delay-300 duration-0'

// What asks the server again: a change of any of these puts every row back and clears the selection.
const queryKeyOf = ({ view, q, sort, page, pageSize, f }: ListState) =>
  JSON.stringify([view, q, sort, page, pageSize, f])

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
  // A new query drops the selection for good, also what an action still on its way would leave; hiding a column does not.
  if (chosen.key !== queryKey) setChosen({ key: queryKey, ids: [] })
  const selected = chosen.key === queryKey ? chosen.ids : []
  const select = (ids: string[]) =>
    setChosen((current) => (current.key === queryKey ? { key: queryKey, ids } : current))
  // An action that clears the selection empties the bar under the focus: it moves to the table's first checkbox
  // («Seleccionar todos» over a table), never to the body.
  const tableRef = useRef<HTMLDivElement>(null)
  const restoreFocus = useCallback(() => {
    tableRef.current?.querySelector<HTMLElement>('input[type="checkbox"]')?.focus()
  }, [])
  const columns = visibleColumns(config, state).reduce((sum, column) => sum + column.width, 0)
  const width = columns + (config.select ? WIDTH.select : 0) + (config.actions ? WIDTH.actions : 0)
  // A tree list has no columns: the page keeps its own width.
  const drawnAsTree = mode === 'tree' && config.tree?.row !== undefined
  usePageWidth(config.main && !drawnAsTree ? width : null)

  const more = config.pager !== false && config.pager.more === true
  const controlled = { config, state, onStateChange, labels }
  const rows = data?.items ?? []
  // «No results» only when nothing matches. A page past the end (its last rows deleted) keeps the table and the pager,
  // and asks for the last page that has rows.
  const empty = data !== undefined && rows.length === 0 && data.total === 0
  const last = Math.max(1, Math.ceil((data?.total ?? 0) / state.pageSize))
  useEffect(() => {
    if (data && data.items.length === 0 && data.total > 0 && state.page > last) {
      onStateChange({ ...state, page: last })
    }
  }, [data, state, last, onStateChange])
  const focus = useEmptyFocus(empty)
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
      onRowOpen={props.onRowOpen}
      openId={props.openId}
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
          total={data?.total}
          mode={mode}
          onModeChange={(id) => {
            setOwnMode(id)
            props.onModeChange?.(id)
          }}
          draftTotal={props.draftTotal}
          savedViews={props.savedViews}
        />
        <div
          ref={focus.content}
          tabIndex={-1}
          aria-busy={props.busy || undefined}
          className={cx('outline-hidden', props.busy && BUSY)}
        >
          {empty ? (
            <section
              ref={focus.empty}
              tabIndex={-1}
              aria-label={config.noun.none}
              className="outline-hidden"
            >
              <ListEmpty {...controlled} />
            </section>
          ) : (
            body
          )}
        </div>
        {data && !empty && drawnAsTree && (
          <div className="text-body text-text-2">
            <span aria-live="polite">{countOf(config, countMatches({ config, state, rows }))}</span>
          </div>
        )}
        {data && !empty && !drawnAsTree && !more && (
          <ListPager {...controlled} total={data.total} />
        )}
        {data && !empty && !drawnAsTree && more && (
          <ListMore {...controlled} loaded={rows.length} loadMore={props.loadMore} />
        )}
      </div>
    </div>
  )
}

// When the list empties under the focus (a bulk action deleted the last rows), the table and its bar go with the
// focused control: the focus moves to «No results», its button if it has one, never to the body. Kept by the list,
// which stays mounted. A blur with no next target (the focused control removed) still counts as inside.
function useEmptyFocus(empty: boolean) {
  const content = useRef<HTMLDivElement>(null)
  const target = useRef<HTMLDivElement>(null)
  const inside = useRef(false)

  useEffect(() => {
    const area = content.current
    if (!area) return
    const enter = () => {
      inside.current = true
    }
    const leave = (event: FocusEvent) => {
      const next = event.relatedTarget
      if (next instanceof Node && !area.contains(next)) inside.current = false
    }
    area.addEventListener('focusin', enter)
    area.addEventListener('focusout', leave)

    return () => {
      area.removeEventListener('focusin', enter)
      area.removeEventListener('focusout', leave)
    }
  }, [])

  // And the other way: the button that undoes the filters, or reaches further, goes with «No results».
  const wasEmpty = useRef(empty)
  useLayoutEffect(() => {
    const filled = wasEmpty.current && !empty
    wasEmpty.current = empty
    if (!(empty || filled) || !inside.current) return
    // The focus already somewhere (the person moved it): left alone.
    // On the content itself it was put here, while what was asked for loaded.
    const held = document.activeElement
    if (held && held !== document.body && held !== content.current) return
    if (filled) return content.current?.focus()
    const button = target.current?.querySelector<HTMLElement>('button')
    ;(button ?? target.current)?.focus()
  }, [empty])

  return { content, empty: target }
}
