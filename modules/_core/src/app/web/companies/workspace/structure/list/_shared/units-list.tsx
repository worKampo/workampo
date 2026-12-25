import { getRouteApi, useNavigate } from '@tanstack/react-router'
import {
  DataList,
  FiguresSummary,
  type ListSnapshot,
  type ListState,
  listStateFromSearch,
  listStateToSearch,
  useFiguresOpen,
} from '@workampo/ui/data'
import { Page } from '@workampo/ui/layout'
import { type ReactNode, useCallback } from 'react'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { RECORD_TAB } from '../../../../../_shared/tabs/record-tab/record-tab.hook'
import { useListLabels } from '../../../../../_shared/use-list-labels'
import {
  useCurrentView,
  useSavedViews,
  useSavedViewsConfig,
} from '../../../_shared/saved-views/saved-views.hook'
import { countsOf, hasResults, shownBy, visibleRows } from '../unit-filters/unit-filters'
import { useUnitListConfig } from './unit-list-config'

const structureRoute = getRouteApi('/c/$slug/structure')

// What of the address is not the list's: the drawers and the record's tab.
const DRAWERS = ['unit', 'new', RECORD_TAB]

// The page with the tree of units, its views, filters, search and figures. What the person chooses is in the address;
// the whole tree arrives at once, and the list matches what is typed or filtered by itself. The figures' summary is
// the head's meta line and `actions` sit at the end of the head's row; `children` go after the list.
export function UnitsList({
  title,
  units,
  actions,
  children,
  onOpen,
  onAddInside,
  onMove,
  onDeactivate,
  onReactivate,
}: {
  title: string
  units: UnitList
  actions: ReactNode
  children?: ReactNode
  onOpen: (id: string) => void
  onAddInside: (id: string) => void
  onMove: (id: string) => void
  onDeactivate: (id: string) => void
  onReactivate: (id: string) => void
}) {
  const labels = useListLabels()
  const { slug } = structureRoute.useParams()
  const address: Record<string, unknown> = structureRoute.useSearch()
  const saved = useSavedViews({ slug, table: 'core.units', address })
  const own = useUnitListConfig(units, {
    onOpen,
    onAddInside,
    onMove,
    onDeactivate,
    onReactivate,
  })
  const { items } = units
  const shown = useCallback((state: ListSnapshot) => shownBy(items, state), [items])
  const config = useSavedViewsConfig(own, { views: saved.views, count: shown })
  const navigate = useNavigate()
  const state = listStateFromSearch(config, saved.search)
  const write = (next: ListState) => {
    const drawers = Object.entries(address).filter(([param]) => DRAWERS.includes(param))
    void navigate({
      to: '/c/$slug/structure',
      params: { slug },
      search: { ...listStateToSearch(config, next), ...Object.fromEntries(drawers) },
      replace: true,
      resetScroll: false,
    })
  }
  const change = useCurrentView({ config, address, state, saved, change: write })
  const [figuresOpen, setFiguresOpen] = useFiguresOpen('structure')
  // Nothing matches: the list shows «no results» instead of the ancestors it would keep dimmed.
  const some = hasResults(units.items, state)
  const rows = visibleRows(units.items, state)
  const data = {
    items: some ? rows : [],
    total: some ? rows.length : 0,
    counts: countsOf(units.items),
  }

  return (
    <Page
      title={title}
      actionsStay
      actions={actions}
      meta={
        <FiguresSummary
          config={config}
          labels={labels}
          data={data}
          open={figuresOpen}
          onOpenChange={setFiguresOpen}
        />
      }
    >
      <DataList
        config={config}
        state={state}
        onStateChange={change}
        data={data}
        labels={labels}
        savedViews={saved.actions}
        figuresOpen={figuresOpen}
        onFiguresOpenChange={setFiguresOpen}
        mode="tree"
        onRowOpen={(row) => !row.isRoot && onOpen(row.id)}
      />
      {children}
    </Page>
  )
}
