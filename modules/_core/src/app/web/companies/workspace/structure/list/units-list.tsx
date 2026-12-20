import {
  DataList,
  defaultListState,
  FiguresSummary,
  type ListState,
  useFiguresOpen,
} from '@workampo/ui/data'
import { Page } from '@workampo/ui/layout'
import { type ReactNode, useState } from 'react'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { countsOf, matches, onlyActive } from './unit-filters'
import { useUnitListConfig } from './unit-list-config'
import { useListLabels } from './use-list-labels'

// The page with the tree of units, its filters, search and figures. Everything the person chooses is in the browser:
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
}: {
  title: string
  units: UnitList
  actions: ReactNode
  children?: ReactNode
  onOpen: (id: string) => void
  onAddInside: (id: string) => void
  onMove: (id: string) => void
}) {
  const labels = useListLabels()
  const config = useUnitListConfig(units, { onOpen, onAddInside, onMove })
  const [state, setState] = useState<ListState>(() => defaultListState(config))
  const [figuresOpen, setFiguresOpen] = useFiguresOpen('structure')
  // Nothing matches: the list shows «no results» instead of the ancestors it would keep dimmed.
  const some = units.items.some((row) => matches(row, state))
  const rows = onlyActive(state) ? units.items.filter((row) => row.isActive) : units.items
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
        onStateChange={setState}
        data={data}
        labels={labels}
        figuresOpen={figuresOpen}
        onFiguresOpenChange={setFiguresOpen}
        mode="tree"
        onRowOpen={(row) => !row.isRoot && onOpen(row.id)}
      />
      {children}
    </Page>
  )
}
