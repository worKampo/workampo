import type {
  ListColumn,
  ListConfig,
  ListMenuItem,
  ResolvedListConfig,
} from '../_shared/list-config'
import { resolveViews } from '../list-views/list-views'

const ALL_MENU: ListMenuItem[] = ['save', 'columns', 'sort', 'reset', 'export']

// The ids that never hide: the first column and the ones the config locks.
export function lockedColumnIds<Row>(columns: readonly ListColumn<Row>[]): Set<string> {
  const ids = new Set<string>()
  columns.forEach((column, index) => {
    if (index === 0 || column.locked) ids.add(column.id)
  })
  return ids
}

export function resolveListConfig<Row>(config: ListConfig<Row>): ResolvedListConfig<Row> {
  for (const column of config.columns) {
    if (column.sort && !config.spec.sortable.includes(column.id))
      throw new Error(`The sortable column ${column.id} is not in spec.sortable`)
  }

  const main = config.main ?? config.limit === undefined
  const locked = lockedColumnIds(config.columns)
  const columnsSort = config.columns.some((column) => column.sort)
  const sideMenu: ListMenuItem[] = columnsSort ? ['sort'] : []
  const fallbackMenu = main ? ALL_MENU : sideMenu
  const pager =
    !main || config.limit !== undefined || config.pager === false ? false : (config.pager ?? {})

  const { views, home, figures, start } = resolveViews(config, config.viewsOn ?? main)
  const { startView: _named, ...rest } = config

  return {
    ...rest,
    columns: config.columns.map((column) => ({ ...column, locked: locked.has(column.id) })),
    main,
    url: config.url ?? main,
    menu: config.menu ?? fallbackMenu,
    export: config.export ?? 'front',
    pager,
    // Off for good on a table that has none to offer.
    viewsOn: home !== undefined,
    views,
    ...(home && { startView: home.id }),
    figures,
    start,
  }
}
