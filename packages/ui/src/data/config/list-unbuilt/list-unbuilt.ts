import type { ListConfig } from '../_shared/list-config'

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
  limit: '#336',
  more: '#336',
  url: '#73',
  'views.saved': '#356',
  onSave: '#356',
  'views.fig': '#396',
  'views.value': '#396',
  'views.status': '#396',
  'figures.view': '#396',
  onExport: '#397',
  'pager.step': '#462',
  'pager.tail': '#462',
  'pager.end': '#462',
}

// The declared ones of a config, in the order of the table above.
export function unbuiltListOptions<Row>(config: ListConfig<Row>): string[] {
  const pager = typeof config.pager === 'object' ? config.pager : undefined
  const declared: Record<string, boolean> = {
    views: config.views !== undefined,
    startView: config.startView !== undefined,
    viewsOn: config.viewsOn !== undefined,
    export: config.export !== undefined,
    import: config.import !== undefined,
    'pager.more': typeof config.pager === 'object' && config.pager.more === true,
    'menu.save': config.menu?.includes('save') === true,
    'menu.export': config.menu?.includes('export') === true,
    limit: config.limit !== undefined,
    more: config.more !== undefined,
    url: config.url !== undefined,
    'views.saved': config.views?.some((view) => view.saved !== undefined) === true,
    onSave: config.onSave !== undefined,
    'views.fig': config.views?.some((view) => view.fig !== undefined) === true,
    'views.value': config.views?.some((view) => view.value !== undefined) === true,
    'views.status': config.views?.some((view) => view.status !== undefined) === true,
    'figures.view': config.figures?.some((figure) => figure.view !== undefined) === true,
    onExport: config.onExport !== undefined,
    'pager.step': pager?.step !== undefined,
    'pager.tail': pager?.tail !== undefined,
    'pager.end': pager?.end !== undefined,
  }
  return Object.keys(UNBUILT_LIST_OPTIONS).filter((option) => declared[option])
}
