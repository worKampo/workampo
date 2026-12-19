import type { ListConfig } from './list-config'

// Options the config accepts and types but no component draws yet, each with the ticket that builds it.
export const UNBUILT_LIST_OPTIONS: Record<string, string> = {
  views: '#396',
  startView: '#396',
  viewsOn: '#396',
  export: '#397',
  import: '#357',
  'pager.more': '#462',
  'menu.save': '#356',
  'menu.export': '#397',
}

// The declared ones of a config, in the order of the table above.
export function unbuiltListOptions<Row>(config: ListConfig<Row>): string[] {
  const declared: Record<string, boolean> = {
    views: config.views !== undefined,
    startView: config.startView !== undefined,
    viewsOn: config.viewsOn !== undefined,
    export: config.export !== undefined,
    import: config.import !== undefined,
    'pager.more': typeof config.pager === 'object' && config.pager.more === true,
    'menu.save': config.menu?.includes('save') === true,
    'menu.export': config.menu?.includes('export') === true,
  }
  return Object.keys(UNBUILT_LIST_OPTIONS).filter((option) => declared[option])
}
