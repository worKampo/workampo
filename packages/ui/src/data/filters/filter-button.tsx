import { useEffect, useRef, useState } from 'react'
import { useWide } from '../../_shared/use-wide'
import { Button } from '../../actions/actions'
import { Tooltip } from '../../overlays/overlays'
import type { ListConfig } from '../config/list-config'
import { DataIcons } from '../data-icons'
import type { DataListLabels, ListState } from '../data-list.types'
import { activeFilterCount, effectiveFilters, withFilters } from '../state/list-state'
import { FilterPanel } from './filter-panel'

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
    (on[group.id] ?? []).map(
      (value) => group.options.find((option) => option.value === value)?.label ?? value,
    ),
  )

  return labels.filtersActive(names)
}

// docs/design/components.md, Filters: an icon button that owns the open panel, with the count in ink and a × to clear.
// Under 1024 px the panel is a sheet.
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
      onClose={close}
      onApply={(f) => {
        onStateChange(withFilters(state, f))
        close()
      }}
    />
  )

  return (
    <div ref={root} className="relative inline-flex items-center gap-1">
      <Tooltip content={name} disabled={open} hideOnTouch>
        <Button
          ref={trigger}
          variant="secondary"
          size="icon"
          aria-label={name}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {DataIcons.funnel}
          {count > 0 && (
            <span className="rounded-full bg-ui px-1.5 text-xs font-semibold text-on-ui">
              {count}
            </span>
          )}
        </Button>
      </Tooltip>
      {count > 0 && (
        <Button
          variant="quiet"
          size="icon"
          aria-label={labels.clearFilters}
          onClick={() => onStateChange(withFilters(state, {}))}
        >
          {DataIcons.x}
        </Button>
      )}
      {open && wide && <div className="absolute start-0 top-full z-40 mt-2">{panel}</div>}
      {open && !wide && (
        <div className="fixed inset-0 z-40 flex items-end bg-text/40">
          <div className="w-full rounded-t-xl bg-surface">{panel}</div>
        </div>
      )}
    </div>
  )
}
