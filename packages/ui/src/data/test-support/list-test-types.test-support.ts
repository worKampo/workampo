import type { ReactNode } from 'react'

// Ticket #395, first wave (T1): the planned modules of the table package's pure logic and hooks, loaded at run time
// through computed paths, so a missing module fails only the `it.fails` test that needs it and typecheck passes
// before the code exists. The types below are the test's own, from the contract in `.work/tasks.md`; T3 builds the
// real ones (`config/list-config.ts`, `data-list.types.ts`) and these loaders go away with the `it.fails` marks.

export type TestSpec = {
  sortable: readonly string[]
  defaultSort: string
  search: boolean
  filters: Record<string, { options?: readonly string[]; single?: { default: string } }>
}

export type TestColumn<Row> = {
  id: string
  label: string
  width: number
  cell: (row: Row) => ReactNode
  locked?: boolean
  hidden?: boolean
  sort?: 'text' | 'number' | 'date' | 'state'
}

export type TestFilterGroup = {
  id: string
  label: string
  options: { value: string; label: string }[]
  single?: { def: string }
  all?: string
}

export type TestConfig<Row> = {
  spec: TestSpec
  noun: { one: string; many: string; none: string; all?: string }
  rowId: (row: Row) => string
  columns: TestColumn<Row>[]
  filters?: TestFilterGroup[]
  start?: Record<string, string[]>
  limit?: number
  main?: boolean
  url?: boolean
  menu?: string[]
  pager?: false | { more: true; step?: number; tail?: string }
  export?: 'front' | 'back' | 'off'
  views?: { id: string; label: string; set: Record<string, string[]> }[]
  startView?: string
  viewsOn?: boolean
  import?: { template: string }
}

export type TestResolved<Row> = Omit<
  TestConfig<Row>,
  'main' | 'url' | 'menu' | 'export' | 'pager' | 'viewsOn'
> & {
  main: boolean
  url: boolean
  menu: string[]
  export: 'front' | 'back' | 'off'
  pager: false | object
  viewsOn: boolean
}

export type TestState = {
  q: string
  sort: string
  page: number
  pageSize: number
  f: Record<string, string[]>
  hidden: string[]
}

export type TestListQuery = {
  page: number
  pageSize: number
  q: string
  sort: string
  filters: Record<string, string[]>
}

export type TestKeptRows = { fresh: string[]; changed: string[] }

export type TestTreeRow<Row> = {
  row: Row
  id: string
  depth: number
  match: boolean
  anc: boolean
  kids: number
  open: boolean
}
