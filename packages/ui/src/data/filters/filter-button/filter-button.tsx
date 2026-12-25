import { useEffect, useRef, useState } from 'react'
import { cx } from '../../../_shared/cx'
import { useWide } from '../../../_shared/use-wide'
import { Tooltip } from '../../../overlays/overlays'
import { effectiveFilters } from '../../config/_shared/filter-sets'
import type { ListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { activeFilterCount, withFilters } from '../../state/list-state/list-state'
import { FilterPanel } from '../filter-panel/filter-panel'
import { optionLabel } from '../filter-panel/filter-panel.filter-model'
import { FilterSheet } from './filter-button.filter-sheet'

// The name the button and its tooltip share: «Filtros», «Filtros: Miembro, Activo», «Filtros (3)».
function nameOf<Row>({
  config,
  state,
  labels,
}: {
  config: ListConfig<Row>
  state: ListState
  labels: DataListLabels
}): string {
  const count = activeFilterCount(config, state.f)
  if (count === 0) return labels.filters
  if (count > 2) return labels.filtersCount(count)
  const on = effectiveFilters(config, state.f)
  const names = (config.filters ?? []).flatMap((group) =>
    (on[group.id] ?? []).map((value) => optionLabel(group, value)),
  )

  return labels.filtersActive(names)
}

const INNER =
  'btn-press inline-flex items-center justify-center text-text-1b hover:bg-text/7 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui'

// docs/design/components.md, Filters: one frame (`--field-line` with filters on; on a screen with a mouse and none on,
// its border shows only on hover), the funnel with the count in ink and, behind a thin line, the ×. It owns the open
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
  const name = nameOf({ config, state, labels })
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
      <span
        className={cx(
          'inline-flex h-9 items-stretch rounded-lg border pointer-coarse:h-11',
          count > 0
            ? 'border-field-line bg-surface'
            : 'border-transparent hover:border-border-hard pointer-coarse:border-border-hard',
          open && 'border-border-hard',
        )}
      >
        <Tooltip content={name} disabled={open} hideOnTouch>
          <button
            ref={trigger}
            type="button"
            aria-label={name}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={cx(INNER, 'min-w-8 gap-1.5 rounded-md px-2 pointer-coarse:min-w-11')}
          >
            {DataIcons.funnel}
            {count > 0 && (
              <span className="rounded-full bg-ui px-1.5 text-xs font-semibold text-on-ui">
                {count}
              </span>
            )}
          </button>
        </Tooltip>
        {count > 0 && (
          <Tooltip content={labels.clearFilters} hideOnTouch>
            <button
              type="button"
              aria-label={labels.clearFilters}
              onClick={() => {
                onStateChange(withFilters(state, {}))
                // The open panel's draft held the cleared filters: showing it would apply them again.
                if (open) close()
              }}
              className={cx(INNER, 'w-8 rounded-e-md border-s border-border pointer-coarse:w-11')}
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
