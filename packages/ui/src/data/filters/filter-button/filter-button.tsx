import { useEffect, useRef, useState } from 'react'
import { cx } from '../../../_shared/cx'
import { useWide } from '../../../_shared/use-wide'
import { Tooltip } from '../../../overlays/overlays'
import { framedClass, framedClearClass, framedMainClass } from '../../_shared/framed'
import { effectiveFilters } from '../../config/_shared/filter-sets'
import type { ListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import {
  activeFilterCount,
  currentView,
  filtersChanged,
  viewFilters,
  withFilters,
} from '../../state/list-state/list-state'
import { FilterPanel } from '../filter-panel/filter-panel'
import { optionLabel } from '../filter-panel/filter-panel.filter-model'
import { FilterSheet } from './filter-button.filter-sheet'

// The name the button and its tooltip share: «Filtros», «Filtros: Miembro, Activo», «Filtros (3)», and «Filtros de la
// vista: …» while they are exactly the view's.
function nameOf<Row>({
  config,
  state,
  labels,
  fromView,
}: {
  config: ListConfig<Row>
  state: ListState
  labels: DataListLabels
  fromView: boolean
}): string {
  const count = activeFilterCount(config, state.f)
  if (count === 0) return labels.filters
  if (count > 2) return fromView ? labels.viewFiltersCount(count) : labels.filtersCount(count)
  const on = effectiveFilters(config, state.f)
  const names = (config.filters ?? []).flatMap((group) =>
    (on[group.id] ?? []).map((value) => optionLabel(group, value)),
  )

  return fromView ? labels.viewFilters(names) : labels.filtersActive(names)
}

// docs/design/components.md, Filters: one frame (`--field-line` with filters on; on a screen with a mouse and none on,
// its border shows only on hover), the funnel with the count in ink (hollow while the filters are the view's own) and,
// behind a thin line once they are not, the × that brings the view's back. It owns the open
// panel: a popover on desktop, a modal bottom sheet under 1024 px. Esc and a click outside drop the draft.
export function FilterButton<Row>({
  config,
  state,
  onStateChange,
  labels,
  counts,
  draftTotal,
}: {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  counts?: Record<string, Record<string, number>> | undefined
  draftTotal?: ((f: Record<string, string[]>) => number | undefined) | undefined
}) {
  const [open, setOpen] = useState(false)
  const wide = useWide()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const count = activeFilterCount(config, state.f)
  const own = viewFilters(config, state)
  const viewHasFilters = activeFilterCount(config, own) > 0
  const changed = filtersChanged(config, state)
  const fromView = viewHasFilters && !changed
  const name = nameOf({ config, state, labels, fromView })
  const undo = viewHasFilters ? labels.backToViewFilters : labels.clearFilters
  // The sheet's «Cerrar»: drawn once the labels carry it.
  const closeLabel = labels.close

  useEffect(() => {
    if (!open || !wide) return
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)

    return () => document.removeEventListener('pointerdown', away)
  }, [open, wide])

  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }
  const panel = (
    <FilterPanel
      config={config}
      labels={labels}
      f={state.f}
      view={viewHasFilters ? currentView(config, state) : undefined}
      counts={counts}
      draftTotal={draftTotal}
      sheet={!wide}
      onClose={close}
      onApply={(f) => {
        onStateChange(withFilters(state, f))
        close()
      }}
    />
  )

  return (
    <div ref={root} className="relative inline-flex">
      <span className={framedClass(count > 0 || changed)}>
        <Tooltip content={name} disabled={open} hideOnTouch>
          <button
            ref={trigger}
            type="button"
            aria-label={name}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={framedMainClass}
          >
            {DataIcons.funnel}
            {count > 0 && (
              <span
                data-from-view={fromView || undefined}
                className={cx(
                  'rounded-full px-1.5 text-xs font-semibold',
                  fromView ? 'inset-ring inset-ring-current' : 'bg-ui text-on-ui',
                )}
              >
                {count}
              </span>
            )}
          </button>
        </Tooltip>
        {changed && (
          <Tooltip content={undo} hideOnTouch>
            <button
              type="button"
              aria-label={undo}
              onClick={() => {
                onStateChange(withFilters(state, own))
                // The open panel's draft held the cleared filters: showing it would apply them again.
                if (open) close()
              }}
              className={framedClearClass}
            >
              {DataIcons.x}
            </button>
          </Tooltip>
        )}
      </span>
      {open && wide && (
        <div
          data-side="top"
          className="menu-side absolute start-0 top-full z-40 mt-2 motion-safe:animate-menu"
        >
          {panel}
        </div>
      )}
      {open && !wide && (
        <FilterSheet onClose={close} closeLabel={closeLabel}>
          {panel}
        </FilterSheet>
      )}
    </div>
  )
}
