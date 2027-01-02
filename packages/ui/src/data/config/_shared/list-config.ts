import type { ListSpec } from '@workampo/protocol/list-query'
import type { ReactNode } from 'react'

export type ListColumnSort = 'text' | 'number' | 'date' | 'state'

export type ListColumn<Row> = {
  id: string
  label: string
  // Px the column asks for: the page width adds them up.
  width: number
  // `query` is the search text of the list, for a cell that marks it.
  cell: (row: Row, query: string) => ReactNode
  // The identity column, never hidden (the first column is locked by default).
  locked?: boolean
  // Off by default.
  hidden?: boolean
  // Sortable; its id must be in `spec.sortable`. Names the «Dirección» words.
  sort?: ListColumnSort
}

export type ListFilterOption = {
  value: string
  label: string
  badge?: ReactNode
  avatar?: ReactNode
  // In a tree, how far in it goes; while searching it goes at the edge and `under` says what is above it.
  depth?: number
  under?: string
}

export type ListFilterGroup<Row> = {
  // A key of `spec.filters`.
  id: string
  label: string
  options: ListFilterOption[]
  // One choice; its default does not count as a filter.
  single?: { def: string }
  // On a group of one choice, one more: the person's own range of days, a value `<from>..<to>` (`YYYY-MM-DD`, either
  // may be missing). `nameOf` names it.
  range?: { label: string; from: string; to: string }
  // The name of a value that is no option, as one an address brings: it is kept and shown, to be removed. Undefined, or
  // no `nameOf`: it is dropped.
  nameOf?: (value: string) => string | undefined
  // As many values as the API takes: at that number the rest can not be checked and `text` says why, and an address with
  // more keeps the first ones.
  max?: { values: number; text: string }
  // An empty list does not offer to clear it when it is the only one chosen, as a period wider than its default.
  keepWhenEmpty?: boolean
  // The index's «nothing chosen» text; the default is `labels.allOptions`.
  all?: string
  // The row's value, to tell a kept row that no longer matches.
  of?: (row: Row) => string
  // Instead of `of` when a value is a period or a range.
  test?: (row: Row, value: string) => boolean
  // A search inside the group, with this placeholder (the panel offers it past 6 options).
  search?: string
}

export type ListFigure = {
  id: string
  label: string
  set: Record<string, string[]>
  badge?: ReactNode
  value?: number
  // The state's badge, as the table shows it.
  status?: ReactNode
  // On a list with views: the name of the view this figure becomes when no view has its set.
  view?: string
}

export type ListBulkAction = {
  id: string
  label: string
  icon?: ReactNode
  // The rows that stay chosen; with a promise the bar waits for it, and nothing else can be done meanwhile.
  act: (ids: string[]) => string[] | undefined | Promise<string[] | undefined>
}

export type ListMenuItem = 'save' | 'columns' | 'sort' | 'reset' | 'export'

export type ListPagerConfig = {
  // «Cargar más» instead of numbered pages: a large list by date, read by cursor, with no total.
  more?: true
  // What follows the count of the rows loaded: «últimos 30 días».
  tail?: string
  // Once nothing is left: what it says and, when the list can reach further, the button that does it.
  end?: { text: string; action?: { label: string; act: () => void } }
}

// All that the controls of a table set, as a saved view keeps it. The page of the results is not part of it.
export type ListSnapshot = {
  f: Record<string, string[]>
  q: string
  sort: string
  hidden: string[]
  pageSize: number
}

// A view of the table. A predefined one is its filters, and everything else as the table's default (`list-views.ts`).
export type ListView = {
  id: string
  label: string
  set: Record<string, string[]>
  // A view the person saved, with all it keeps: its filters are then these, not `set`. Never the one the list opens in.
  saved?: ListSnapshot
  // The view's figure: its label, with `value` and `status` as a figure has them.
  fig?: string
  value?: number
  status?: ReactNode
}
// Accepted and typed, not drawn yet: it has its ticket in `list-unbuilt.ts`.
export type ListImport = { template: string }

export type ListConfig<Row> = {
  // The list's `defineList`: sortable, defaultSort, search, filters.
  spec: ListSpec
  noun: { one: string; many: string; none: string; all?: string }
  rowId: (row: Row) => string
  // For «Seleccionar X».
  rowName?: (row: Row) => string
  columns: ListColumn<Row>[]
  // What each row offers, at its end: the table's last column, whose header is only read (`label`), and the end of the
  // card on touch. A tree list has its own.
  actions?: { label: string; cell: (row: Row) => ReactNode }
  // The row on touch (below 1024 px).
  card?: (row: Row) => ReactNode
  search?: { label: string; placeholder: string; text?: (row: Row) => string }
  filters?: ListFilterGroup<Row>[]
  // The filters the list opens with; on a list with views, its home view's.
  start?: Record<string, string[]>
  figures?: ListFigure[]
  // `print` adds «Imprimir las marcadas» to the common ones; `title` heads the sheet.
  select?: {
    bulk: ListBulkAction[]
    common?: ListBulkAction[]
    print?: { title: string }
    start?: string[]
  }
  pager?: false | ListPagerConfig
  // A short list, as a record's: cards at every width, the first `limit` rows and «Ver N más» in place. It is given every
  // row, and searches them itself (`search.text`).
  limit?: number
  more?: { href?: string; label: (n: number) => string }
  main?: boolean
  url?: boolean
  menu?: ListMenuItem[]
  modes?: { label: string; items: { id: string; label: string }[] }
  tree?: {
    parent: (row: Row) => string | null
    // The tree list's accessible name; the list's plural noun by default.
    label?: string
    // With `row`, the tree mode draws a tree list instead of a table, at every width: each item is what `row`
    // returns, with what `actions` returns at its end. `query` is the search text; `kids`, the children shown.
    row?: (row: Row, query: string, info: { kids: number }) => ReactNode
    actions?: (row: Row) => ReactNode
  }
  // A row that is a reference, not a record (the company above its units): the page's background, no hover, and a
  // click on it opens nothing.
  reference?: (row: Row) => boolean
  emptyText?: string
  countText?: (n: number) => string
  // With none, a main list has one named `noun.all`, and each figure is one more.
  views?: ListView[]
  // The view the list opens in; the first one by default.
  startView?: string
  // The views button; on by default on a main list.
  viewsOn?: boolean
  export?: 'front' | 'back' | 'off'
  import?: ListImport
  // What the CSV export does with the rows.
  onExport?: (rows: Row[]) => void
}

// What `resolveListConfig` hands the components: every default filled in.
export type ResolvedListConfig<Row> = Omit<
  ListConfig<Row>,
  'main' | 'url' | 'menu' | 'export' | 'pager' | 'viewsOn'
> & {
  main: boolean
  url: boolean
  menu: ListMenuItem[]
  export: 'front' | 'back' | 'off'
  pager: false | ListPagerConfig
  viewsOn: boolean
}
