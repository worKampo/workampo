import { type FilterSet, knownValues, sameFilters } from '../_shared/filter-sets'
import type { ListConfig, ListFigure, ListSnapshot, ListView } from '../_shared/list-config'
import { lockedColumnIds } from '../_shared/locked-columns'
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from '../_shared/page-sizes'

// The id of the view a table gets when it declares none.
const WHOLE = 'all'

export type ListViews = {
  // The predefined views and then the person's, none on a list without them (a secondary one, or `viewsOn: false`).
  views: ListView[]
  // The view the list opens in: its filters and everything else at the table's default.
  home?: ListView
  figures: ListFigure[]
  // The filters the list opens with.
  start: FilterSet
}

// The figures of a list with views are its views: the same id, so choosing one chooses its view.
const figureOf = ({ id, label, set, fig, value, status }: ListView): ListFigure => ({
  id,
  label: fig ?? label,
  set,
  ...(value !== undefined && { value }),
  ...(status !== undefined && { badge: status }),
})

const figuresOf = (views: ListView[]) =>
  views.filter((view) => view.fig !== undefined).map(figureOf)

function withFigure<Row>(
  config: ListConfig<Row>,
  { views, figure }: { views: ListView[]; figure: ListFigure },
): ListView[] {
  const value = figure.value
  const status = figure.badge ?? figure.status
  const drawn = {
    fig: figure.label,
    ...(value !== undefined && { value }),
    ...(status !== undefined && { status }),
  }
  // By id first: a config already resolved has the figures of its own views.
  const same =
    views.find((view) => view.id === figure.id) ??
    views.find((view) => sameFilters(config, view.set, figure.set))
  if (same) return views.map((view) => (view === same ? { ...view, ...drawn } : view))
  const whole = sameFilters(config, figure.set, {}) ? config.noun.all : undefined
  const label = figure.view ?? whole ?? figure.label

  return [...views, { id: figure.id, label, set: figure.set, ...drawn }]
}

const declaredViews = <Row>(config: ListConfig<Row>) =>
  (config.views ?? []).filter((view) => !view.saved)

// What a saved view keeps, without what the table no longer has: a filter or a value, a column, an order.
function currentSnapshot<Row>(config: ListConfig<Row>, saved: ListSnapshot): ListSnapshot {
  const locked = lockedColumnIds(config.columns)
  const f: FilterSet = {}
  for (const group of config.filters ?? []) {
    const values = knownValues(group, saved.f[group.id] ?? [])
    if (values.length > 0) f[group.id] = values
  }

  return {
    f,
    q: config.search ? saved.q : '',
    sort: config.spec.sortable.includes(saved.sort.replace(/^-/, ''))
      ? saved.sort
      : config.spec.defaultSort,
    hidden: config.columns
      .filter((column) => saved.hidden.includes(column.id) && !locked.has(column.id))
      .map((column) => column.id),
    pageSize: PAGE_SIZES.includes(saved.pageSize) ? saved.pageSize : DEFAULT_PAGE_SIZE,
  }
}

const savedViews = <Row>(config: ListConfig<Row>): ListView[] =>
  (config.views ?? []).flatMap(({ id, label, saved, value }) => {
    if (!saved) return []
    const snapshot = currentSnapshot(config, saved)

    return [{ id, label, set: snapshot.f, saved: snapshot, ...(value !== undefined && { value }) }]
  })

function predefinedViews<Row>(config: ListConfig<Row>): ListView[] {
  const declared = declaredViews(config)
  const figures = config.figures ?? []
  const start = config.start ?? {}
  // With none declared, the list opens with the filters it starts with, not with its first figure's.
  const opens = figures.some(({ id, set }) => id === WHOLE || sameFilters(config, set, start))
  const whole =
    declared.length > 0 || opens || config.noun.all === undefined
      ? []
      : [{ id: WHOLE, label: config.noun.all, set: start }]

  return figures.reduce(
    (views, figure) => withFigure(config, { views, figure }),
    [...declared, ...whole],
  )
}

function homeOf<Row>(config: ListConfig<Row>, views: ListView[]): ListView | undefined {
  const named = views.find((view) => view.id === config.startView)
  if (named) return named
  const opens = declaredViews(config).length
    ? undefined
    : views.find((view) => sameFilters(config, view.set, config.start ?? {}))

  return opens ?? views[0]
}

// docs/design/patterns.md, Lists, Views: every figure is a view, and a table with views always has a home one with a
// name. The person's own views follow the predefined ones. The same config gives the same views however many times it is resolved.
export function resolveViews<Row>(config: ListConfig<Row>, viewsOn: boolean): ListViews {
  if (!viewsOn) {
    const declared = declaredViews(config)
    const home = homeOf(config, declared)

    return {
      views: [],
      figures: [...figuresOf(declared), ...(config.figures ?? [])],
      start: home?.set ?? config.start ?? {},
    }
  }
  const views = predefinedViews(config)
  const home = homeOf(config, views)

  return {
    views: [...views, ...savedViews(config)],
    ...(home && { home }),
    figures: figuresOf(views),
    start: home?.set ?? config.start ?? {},
  }
}
