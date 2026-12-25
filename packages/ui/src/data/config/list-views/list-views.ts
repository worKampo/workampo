import { type FilterSet, sameFilters } from '../_shared/filter-sets'
import type { ListConfig, ListFigure, ListView } from '../_shared/list-config'

// The id of the view a table gets when it declares none.
const WHOLE = 'all'

export type ListViews = {
  // The predefined views, none on a list without them (a secondary one, or `viewsOn: false`).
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

function predefinedViews<Row>(config: ListConfig<Row>): ListView[] {
  // A saved view is the person's, not the screen's: they come with their ticket (`list-unbuilt.ts`).
  const declared = (config.views ?? []).filter((view) => !view.saved)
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
  const opens = config.views?.length
    ? undefined
    : views.find((view) => sameFilters(config, view.set, config.start ?? {}))

  return opens ?? views[0]
}

// docs/design/patterns.md, Lists, Views: every figure is a view, and a table with views always has a home one with a
// name. The same config gives the same views however many times it is resolved.
export function resolveViews<Row>(config: ListConfig<Row>, viewsOn: boolean): ListViews {
  if (!viewsOn) {
    const declared = config.views ?? []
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
    views,
    ...(home && { home }),
    figures: figuresOf(views),
    start: home?.set ?? config.start ?? {},
  }
}
