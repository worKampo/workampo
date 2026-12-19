import type {
  TestConfig,
  TestKeptRows,
  TestListQuery,
  TestResolved,
  TestState,
  TestTreeRow,
} from './list-test-types.test-support'

// Ticket #395, first wave (T1): the planned modules of the table package's pure logic and hooks, loaded at run time
// through computed paths, so a missing module fails only the `it.fails` test that needs it and typecheck passes
// before the code exists. T3 builds the real modules and these loaders go away with the `it.fails` marks.

type Loaded<Module> = { [Name in keyof Module]-?: NonNullable<Module[Name]> }

async function load<Module extends object>(
  path: string,
  names: (keyof Module)[],
): Promise<Loaded<Module>> {
  const module: unknown = await import(/* @vite-ignore */ path)
  const found = module as Partial<Module>
  for (const name of names) {
    if (found[name] === undefined) throw new Error(`${path} is not built yet`)
  }

  return found as Loaded<Module>
}

const CONFIG_DEFAULTS = '../config/list-config-defaults'
const UNBUILT = '../config/list-unbuilt'
const LIST_STATE = '../state/list-state'
const LIST_URL = '../state/list-url'
const LIST_QUERY = '../state/list-query'
const LIST_TREE = '../state/list-tree'
const USE_LIST_KEEP = '../state/use-list-keep'
const USE_FIGURES_OPEN = '../state/use-figures-open'

export function loadListConfigDefaults() {
  return load<{
    resolveListConfig: <Row>(config: TestConfig<Row>) => TestResolved<Row>
  }>(CONFIG_DEFAULTS, ['resolveListConfig'])
}

export function loadListUnbuilt() {
  return load<{
    UNBUILT_LIST_OPTIONS: Record<string, string>
    unbuiltListOptions: <Row>(config: TestConfig<Row>) => string[]
  }>(UNBUILT, ['UNBUILT_LIST_OPTIONS', 'unbuiltListOptions'])
}

export function loadListState() {
  return load<{
    defaultListState: <Row>(config: TestConfig<Row>) => TestState
    nextSort: (state: TestState, colId: string) => TestState
    withSearch: (state: TestState, q: string) => TestState
    withFilters: (state: TestState, f: Record<string, string[]>) => TestState
    withPageSize: (state: TestState, pageSize: number) => TestState
    withPage: (state: TestState, page: number) => TestState
    toggleColumn: <Row>(config: TestConfig<Row>, state: TestState, id: string) => TestState
    isListEdited: <Row>(config: TestConfig<Row>, state: TestState) => boolean
    activeFilterCount: <Row>(config: TestConfig<Row>, f: Record<string, string[]>) => number
  }>(LIST_STATE, [
    'defaultListState',
    'nextSort',
    'withSearch',
    'withFilters',
    'withPageSize',
    'withPage',
    'toggleColumn',
    'isListEdited',
    'activeFilterCount',
  ])
}

export function loadListUrl() {
  return load<{
    listStateFromSearch: <Row>(
      config: TestConfig<Row>,
      search: Record<string, unknown>,
    ) => TestState
    listStateToSearch: <Row>(config: TestConfig<Row>, state: TestState) => Record<string, string>
  }>(LIST_URL, ['listStateFromSearch', 'listStateToSearch'])
}

export function loadListQuery() {
  return load<{
    listStateToQuery: <Row>(config: TestConfig<Row>, state: TestState) => TestListQuery
  }>(LIST_QUERY, ['listStateToQuery'])
}

export function loadListTree() {
  return load<{
    treeRows: <Row>(
      rows: Row[],
      options: {
        id: (row: Row) => string
        parent: (row: Row) => string | null
        // The ids that match the search and the filters; none when nothing narrows the list.
        matches?: ReadonlySet<string> | null
        // Whether the person left the branch open (every branch is open by default).
        open: (id: string) => boolean
      },
    ) => TestTreeRow<Row>[]
  }>(LIST_TREE, ['treeRows'])
}

export function loadUseListKeep() {
  return load<{
    useListKeep: (queryKey: string) => {
      kept: TestKeptRows
      keep: (rows: { fresh?: string[]; changed?: string[] }) => void
      remove: (ids: string[]) => void
      removing: string[]
    }
  }>(USE_LIST_KEEP, ['useListKeep'])
}

export function loadUseFiguresOpen() {
  return load<{
    useFiguresOpen: (key: string) => [boolean, (open: boolean) => void]
  }>(USE_FIGURES_OPEN, ['useFiguresOpen'])
}
