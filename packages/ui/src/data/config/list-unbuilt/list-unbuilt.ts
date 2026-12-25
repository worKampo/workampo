import type { ListConfig } from '../_shared/list-config'

// Options the config accepts and types but no component draws yet, each with the ticket that builds it.
export const UNBUILT_LIST_OPTIONS: Record<string, string> = {
  export: '#397',
  import: '#357',
  'menu.save': '#356',
  'menu.export': '#397',
  limit: '#336',
  more: '#336',
  url: '#73',
  'views.saved': '#356',
  onSave: '#356',
  onExport: '#397',
}

// The declared ones of a config, in the order of the table above.
export function unbuiltListOptions<Row>(config: ListConfig<Row>): string[] {
  const declared: Record<string, boolean> = {
    export: config.export !== undefined,
    import: config.import !== undefined,
    'menu.save': config.menu?.includes('save') === true,
    'menu.export': config.menu?.includes('export') === true,
    limit: config.limit !== undefined,
    more: config.more !== undefined,
    url: config.url !== undefined,
    'views.saved': config.views?.some((view) => view.saved !== undefined) === true,
    onSave: config.onSave !== undefined,
    onExport: config.onExport !== undefined,
  }
  return Object.keys(UNBUILT_LIST_OPTIONS).filter((option) => declared[option])
}
