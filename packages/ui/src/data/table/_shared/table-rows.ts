import { useState } from 'react'
import { plain } from '../../../_shared/plain'
import { effectiveFilters } from '../../config/_shared/filter-sets'
import type { ListColumn, ResolvedListConfig } from '../../config/_shared/list-config'
import type { KeptRows, ListState } from '../../data-list/data-list.types'
import { treeRows } from '../../state/list-tree/list-tree'

// The focus ring of the table's own buttons.
export const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui'

// A row as the table draws it: its depth (0 outside the tree) and, for a kept row, why it no longer matches.
export type Line<Row> = {
  row: Row
  id: string
  depth: number
  kept: boolean
  // Tree only: a branch (`kids`), whether it is open, and an ancestor shown dimmed for a match below it.
  kids: number
  open: boolean
  anc: boolean
  mark: 'filters' | 'search' | null
}

type Options<Row> = {
  config: ResolvedListConfig<Row>
  state: ListState
  rows: Row[]
  tree: boolean
  kept?: KeptRows | undefined
  // The tree's branches the person closed.
  closed?: ReadonlySet<string> | undefined
}

// The visible columns: the locked ones always, the rest unless the state hides them.
export function visibleColumns<Row>(
  config: ResolvedListConfig<Row>,
  state: ListState,
): ListColumn<Row>[] {
  return config.columns.filter((column) => column.locked || !state.hidden.includes(column.id))
}

function matchesFilters<Row>(options: Options<Row>, row: Row): boolean {
  const { config, state } = options

  return Object.entries(effectiveFilters(config, state.f)).every(([id, values]) => {
    const group = config.filters?.find((candidate) => candidate.id === id)
    const { test, of } = group ?? {}
    if (test) return values.some((value) => test(row, value))
    if (of) return values.includes(of(row))

    return true
  })
}

function matchesSearch<Row>({ config, state }: Options<Row>, row: Row): boolean {
  const text = config.search?.text
  const q = plain(state.q.trim())

  return !text || !q || plain(text(row)).includes(q)
}

type Node = { depth: number; kids: number; anc: boolean }
const FLAT: Node = { depth: 0, kids: 0, anc: false }

// The ids of the rows that match the search and the filters; none while nothing narrows the list.
function matchIds<Row>(options: Options<Row>): Set<string> | null {
  const { config, state, rows, kept } = options
  const narrow = state.q.trim() !== '' || Object.keys(effectiveFilters(config, state.f)).length > 0
  if (!narrow) return null

  // A kept row stays, matching or not: `buildLines` marks it amber when it does not.
  const stay = new Set([...(kept?.fresh ?? []), ...(kept?.changed ?? [])])

  return new Set(
    rows
      .filter(
        (row) =>
          stay.has(config.rowId(row)) ||
          (matchesFilters(options, row) && matchesSearch(options, row)),
      )
      .map(config.rowId),
  )
}

// The rows that are results: those matching the search and the filters (all while nothing narrows the list), never a
// reference row nor an ancestor kept only to show the way.
export function countMatches<Row>(options: Pick<Options<Row>, 'config' | 'state' | 'rows'>) {
  const { config, rows } = options
  const matches = matchIds({ ...options, tree: true })

  return rows.filter(
    (row) => !config.reference?.(row) && (matches === null || matches.has(config.rowId(row))),
  ).length
}

// The rows that match the search and the filters, for a short list, which has them all.
export function matchingRows<Row>(options: Pick<Options<Row>, 'config' | 'state' | 'rows'>) {
  const narrow = { ...options, tree: false }

  return options.rows.filter((row) => matchesFilters(narrow, row) && matchesSearch(narrow, row))
}

// The tree in hierarchy order, with the closed branches' descendants left out.
function treeNodes<Row>(options: Options<Row>, tree: { parent: (row: Row) => string | null }) {
  const { config, rows, closed } = options
  const nodes = treeRows(rows, {
    id: config.rowId,
    parent: tree.parent,
    matches: matchIds(options),
    open: () => true,
  })
  const shown: { row: Row; node: Node; open: boolean }[] = []
  let hiddenBelow = Number.POSITIVE_INFINITY
  for (const { row, id, depth, kids, anc } of nodes) {
    if (depth > hiddenBelow) continue
    const open = !closed?.has(id)
    hiddenBelow = kids > 0 && !open ? depth : Number.POSITIVE_INFINITY
    shown.push({ row, node: { depth, kids, anc }, open })
  }

  return shown
}

// The rows in the order to draw: the fresh ones first, the rest as given; the tree keeps its hierarchy.
export function buildLines<Row>(options: Options<Row>): Line<Row>[] {
  const { config, rows, tree, kept } = options
  const fresh = new Set(kept?.fresh)
  const keptIds = new Set([...fresh, ...(kept?.changed ?? [])])
  const line = (row: Row, node: Node & { open?: boolean }): Line<Row> => {
    const id = config.rowId(row)
    const isKept = keptIds.has(id)
    let mark: Line<Row>['mark'] = null
    if (isKept && !matchesFilters(options, row)) mark = 'filters'
    else if (isKept && !matchesSearch(options, row)) mark = 'search'

    return { row, id, ...node, open: node.open ?? true, kept: isKept, mark }
  }

  if (tree && config.tree)
    return treeNodes(options, config.tree).map(({ row, node, open }) =>
      line(row, { ...node, open }),
    )

  const ordered = [
    ...rows.filter((row) => fresh.has(config.rowId(row))),
    ...rows.filter((row) => !fresh.has(config.rowId(row))),
  ]

  return ordered.map((row) => line(row, FLAT))
}

// The branches the person closed. They are forgotten when the query (search and filters) changes.
export function useClosedBranches(signature: string) {
  const [held, setHeld] = useState<{ signature: string; ids: string[] }>({ signature, ids: [] })
  // The query changed: the closed branches are dropped for good, so coming back to an old query finds none.
  if (held.signature !== signature) setHeld({ signature, ids: [] })
  const ids = held.signature === signature ? held.ids : []
  const toggle = (id: string) =>
    setHeld({
      signature,
      ids: ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
    })

  return { closed: new Set(ids), toggle }
}

const INTERACTIVE =
  'a, button, input, label, select, textarea, [role="button"], [role^="menuitem"], [role="menu"]'

// A click on a row or card opens its record, unless it came from a control inside it, or from
// outside its DOM: React bubbles a portal's clicks (a row menu's items) through the row.
export function rowOpener<Row>(row: Row, onRowOpen: ((row: Row) => void) | undefined) {
  if (!onRowOpen) return undefined

  return (event: { target: EventTarget | null; currentTarget: Element }) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target || !event.currentTarget.contains(target)) return
    const control = target.closest(INTERACTIVE)
    if (control && event.currentTarget.contains(control)) return
    onRowOpen(row)
  }
}
