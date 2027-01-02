import type { ListPage } from '@workampo/protocol/list-query'
import type { ListConfig, ListSnapshot } from '../config/_shared/list-config'

export type ListState = {
  // The view it is in, predefined or saved; none is the home one.
  view?: string
  q: string
  // The contract's form: 'name' or '-name'; never empty.
  sort: string
  page: number
  // 25 | 50 | 100
  pageSize: number
  // Filter group to values.
  f: Record<string, string[]>
  // Hidden column ids.
  hidden: string[]
}

// What came of saving, renaming or deleting a view: `error` is the text that says why it did not work.
export type SaveResult = { ok: true; id: string } | { ok: false; error: string }

// What a person does with their own views. The app keeps them and hands them back in `config.views`.
export type SavedViewActions = {
  // They can save no more of this table.
  full: boolean
  save: (view: { name: string; state: ListSnapshot }) => Promise<SaveResult>
  update: (view: { id: string; name?: string; state?: ListSnapshot }) => Promise<SaveResult>
  remove: (id: string) => Promise<SaveResult>
  // Once it is done and its dialog is gone: where the app says so.
  onDone: (what: 'saved' | 'renamed' | 'deleted') => void
  // Why it failed, when no dialog can say it: «Guardar cambios» has none, and the person may have left the others.
  onFailed: (error: string) => void
}

// Every text comes from the app: the package has no Spanish of its own. A text that takes a number or a name is a function.
export type DataListLabels = {
  // The filters button and its panel.
  filters: string
  filtersActive: (names: string[]) => string
  filtersCount: (count: number) => string
  clearFilters: string
  // The close button of the filters sheet on touch.
  close: string
  showResults: (total?: number) => string
  allOptions: string
  andMore: (first: string, more: number) => string
  filtersBack: string
  searchOptions: (group: string) => string
  // The × inside the search box, apart from the no-results button that clears the search.
  clearSearchInput: string
  // The views button, its × and its menu; the button's name says whether the view is edited.
  views: string
  viewButton: (name: string, edited: boolean) => string
  viewEdited: (name: string) => string
  removeView: string
  predefinedViews: string
  resetView: string
  // The person's own views: their group, what the menu does with them, and its dialogs.
  savedViews: {
    group: string
    save: string
    saveChanges: string
    saveAs: string
    rename: string
    remove: string
    // Why no more can be saved.
    full: string
    saveTitle: string
    renameTitle: string
    name: string
    nameRequired: string
    nameTaken: string
    removeTitle: (name: string) => string
    removeText: string
    cancel: string
    confirmSave: string
    confirmRemove: string
  }
  // The filters button and its panel while the table is in a view with filters of its own.
  viewFilters: (names: string[]) => string
  viewFiltersCount: (count: number) => string
  backToViewFilters: string
  backToViewDraft: string
  fromView: string
  viewNote: (view: string, groups: string[]) => string
  // The table menu.
  tableOptions: string
  visibleColumns: string
  sortBy: string
  direction: string
  directionWords: Record<'text' | 'state' | 'number' | 'date', string[]>
  resetTable: string
  // The figures and their summary.
  figures: string
  showFigures: string
  hideFigures: string
  // The pager.
  pagination: string
  rows: (size: number) => string
  rowsPerPage: string
  range: (range: { from: number; to: number; total: number }) => string
  pageOf: (page: number, pages: number) => string
  page: (page: number) => string
  previousPage: string
  nextPage: string
  // «Cargar más»: its bar and button, the button while it loads, the size's name and the end with no text of its own.
  loadMore: string
  loadingMore: string
  rowsPerLoad: string
  noMore: string
  // No results.
  emptyText: string
  clearSearch: string
  clearFiltersEmpty: string
  clearSearchAndFilters: string
  clearSearchBackToView: string
  seeView: (name: string) => string
  // The selection and the bulk bar.
  selectAll: string
  clearSelection: string
  selectRow: (name: string) => string
  selected: (count: number) => string
  bulkActions: string
  // «Imprimir las marcadas» and, on its sheet, when it was printed.
  printSelected: string
  printedAt: (at: Date) => string
  // Under a short list (`limit`): how many more it shows.
  seeMore: (count: number) => string
  // A tree row's expand and collapse button.
  treeOpen: (name: string) => string
  treeClose: (name: string) => string
  // A kept row that no longer matches.
  notMatchFilters: string
  notMatchSearch: string
}

// Row ids of the rows a list keeps after a create or an edit.
export type KeptRows = { fresh: string[]; changed: string[] }

// What is left of a list read by cursor.
export type ListLoadMore = { hasMore: boolean; loading: boolean; onLoad: () => void }

export type DataListProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  // Items, total and counts from the server; a short list (`limit`) is given every row.
  data: ListPage<Row> | undefined
  labels: DataListLabels
  // With `pager.more`: what loads the next rows under the ones shown. `data.total` is then the rows loaded so far.
  loadMore?: ListLoadMore | undefined
  // The rows shown are the ones of the query before, until the ones asked for arrive.
  busy?: boolean | undefined
  // With it, the views button saves the person's own views; with none, it only picks one.
  savedViews?: SavedViewActions | undefined
  // The person's preference, from `useFiguresOpen`.
  figuresOpen?: boolean | undefined
  onFiguresOpenChange?: ((open: boolean) => void) | undefined
  // Modes: the chosen id (default the first).
  mode?: string | undefined
  onModeChange?: ((id: string) => void) | undefined
  // From `useListKeep`.
  kept?: KeptRows | undefined
  // A record's drawer is open: the flash waits until it closes.
  holdFlash?: boolean | undefined
  // Rows folding out after a delete.
  removing?: string[] | undefined
  // A click on a row or card (not on a control inside it) opens its record.
  onRowOpen?: ((row: Row) => void) | undefined
  // The row whose record is open: it stays marked.
  openId?: string | undefined
  // «Mostrar N» of the filter draft; undefined: «Mostrar» alone.
  draftTotal?: ((f: Record<string, string[]>) => number | undefined) | undefined
}
