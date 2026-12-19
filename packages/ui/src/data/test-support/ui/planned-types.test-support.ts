import type { ComponentType, ReactNode } from 'react'
import type { LABELS } from '../labels.test-support'

// First wave of #395: the table's modules do not exist yet, so each is imported by a variable path and a missing file
// fails its tests instead of the run. The types below are the contract the tests use (`.work/tasks.md`, Shape); the
// code's own types replace them when it lands. File names are part of the contract: one file per component, in kebab case.

export type Labels = typeof LABELS

export type ListSpec = {
  sortable: readonly string[]
  defaultSort: string
  search: boolean
  filters: Record<string, { options?: readonly string[]; single?: { default: string } }>
}
export type ListCounts = Record<string, Record<string, number>>
export type ListPage<Item> = { items: Item[]; total: number; counts: ListCounts }

export type ListState = {
  q: string
  sort: string
  page: number
  pageSize: number
  f: Record<string, string[]>
  hidden: string[]
}
export type KeptRows = { fresh: string[]; changed: string[] }

export type Member = {
  id: string
  name: string
  role: 'owner' | 'admin' | 'member'
  active: 'yes' | 'no'
  joined: string
  points: number
  email: string
  parent: string | null
}

export type ListColumn = {
  id: string
  label: string
  width: number
  cell: (row: Member) => ReactNode
  locked?: boolean | undefined
  hidden?: boolean | undefined
  sort?: 'text' | 'number' | 'date' | 'state' | undefined
}
export type ListFilterOption = { value: string; label: string; badge?: ReactNode }
export type ListFilterGroup = {
  id: string
  label: string
  options: ListFilterOption[]
  single?: { def: string } | undefined
  all?: string | undefined
  of?: ((row: Member) => string) | undefined
  test?: ((row: Member, value: string) => boolean) | undefined
}
export type ListFigure = {
  id: string
  label: string
  set: Record<string, string[]>
  value?: number | undefined
}
export type ListBulkAction = {
  id: string
  label: string
  icon?: ReactNode | undefined
  act: (ids: string[]) => string[] | undefined
}
export type ListConfig = {
  spec: ListSpec
  noun: { one: string; many: string; none: string; all?: string | undefined }
  rowId: (row: Member) => string
  rowName?: ((row: Member) => string) | undefined
  columns: ListColumn[]
  card?: ((row: Member) => ReactNode) | undefined
  search?: { label: string; placeholder: string; text?: (row: Member) => string } | undefined
  filters?: ListFilterGroup[] | undefined
  start?: Record<string, string[]> | undefined
  figures?: ListFigure[] | undefined
  select?: { bulk: ListBulkAction[]; common?: ListBulkAction[] } | undefined
  pager?: false | undefined
  limit?: number | undefined
  main?: boolean | undefined
  url?: boolean | undefined
  menu?: Array<'save' | 'columns' | 'sort' | 'reset' | 'export'> | undefined
  modes?: { label: string; items: { id: string; label: string }[] } | undefined
  tree?: { parent: (row: Member) => string | null } | undefined
  emptyText?: string | undefined
  countText?: ((n: number) => string) | undefined
}

export type Change = (next: ListState) => void

export type DataListProps = {
  config: ListConfig
  state: ListState
  onStateChange: Change
  data: ListPage<Member> | undefined
  labels: Labels
  figuresOpen?: boolean | undefined
  onFiguresOpenChange?: ((open: boolean) => void) | undefined
  mode?: string | undefined
  onModeChange?: ((id: string) => void) | undefined
  kept?: KeptRows | undefined
  holdFlash?: boolean | undefined
  removing?: string[] | undefined
  draftTotal?: ((f: Record<string, string[]>) => number | undefined) | undefined
}

// The parts take what they need of `DataListProps`; `config`, `state`, `onStateChange` and `labels` always.
type Base = { config: ListConfig; labels: Labels }
type Controlled = Base & { state: ListState; onStateChange: Change }

export type DataTableProps = Controlled & {
  rows: Member[]
  mode?: string | undefined
  selected?: string[] | undefined
  onSelectedChange?: ((ids: string[]) => void) | undefined
  kept?: KeptRows | undefined
  holdFlash?: boolean | undefined
  removing?: string[] | undefined
}
export type FilterButtonProps = Controlled & {
  counts?: ListCounts | undefined
  draftTotal?: ((f: Record<string, string[]>) => number | undefined) | undefined
}
export type FilterPanelProps = Base & {
  f: Record<string, string[]>
  counts?: ListCounts | undefined
  draftTotal?: ((f: Record<string, string[]>) => number | undefined) | undefined
  onApply: (f: Record<string, string[]>) => void
  onClose?: (() => void) | undefined
}
export type ListPagerProps = Controlled & { total: number }
export type ListFiguresProps = Controlled & { data: ListPage<Member> | undefined }
export type FiguresSummaryProps = Base & {
  data: ListPage<Member> | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}
export type ListEmptyProps = Controlled
export type BulkBarProps = Base & {
  selected: string[]
  onSelectedChange: (ids: string[]) => void
}
export type ListToolbarProps = Controlled & {
  counts?: ListCounts | undefined
  mode?: string | undefined
  onModeChange?: ((id: string) => void) | undefined
  draftTotal?: ((f: Record<string, string[]>) => number | undefined) | undefined
}
export type ListSearchProps = Controlled
export type TableMenuProps = Controlled

// The URL codec of the state (T1's `state/list-url.ts`), used by the page that owns the route.
export type ListUrl = {
  listStateFromSearch: (config: ListConfig, search: Record<string, unknown>) => ListState
  listStateToSearch: (config: ListConfig, state: ListState) => Record<string, string>
}
