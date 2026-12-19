import { useEffect, useRef, useState } from 'react'
import { Button } from '../../actions/actions'
import type { ListConfig } from '../config/list-config'
import { DataIcons } from '../data-icons'
import type { DataListLabels } from '../data-list.types'
import { effectiveFilters } from '../state/list-state'
import { FilterGroup } from './filter-group'
import { FilterIndex } from './filter-index'
import { type Draft, isTwoLevels } from './filter-model'

// docs/design/patterns.md, Lists, "Filters": a dialog with the draft in its hands. Three filters or fewer (and short
// groups): all in one level. Otherwise an index and one filter at a time, sliding. Nothing applies until «Mostrar».
export function FilterPanel<Row>({
  config,
  labels,
  f,
  counts,
  draftTotal,
  onApply,
  onClose,
}: {
  config: ListConfig<Row>
  labels: DataListLabels
  f: Draft
  counts?: Record<string, Record<string, number>> | undefined
  draftTotal?: ((f: Draft) => number | undefined) | undefined
  onApply: (f: Draft) => void
  onClose?: (() => void) | undefined
}) {
  const [draft, setDraft] = useState<Draft>(() => structuredClone(f))
  const [open, setOpen] = useState<string | null>(null)
  const [came, setCame] = useState<'in' | 'back' | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const groups = config.filters ?? []
  const two = isTwoLevels(config)
  const group = groups.find((candidate) => candidate.id === open)
  const effective = effectiveFilters(config, draft)

  useEffect(() => root.current?.focus(), [])

  const change = (next: Draft) => {
    setDraft(next)
    // One choice: picking is the whole job, so it goes back to the index.
    if (two && group?.single) {
      setOpen(null)
      setCame('back')
    }
  }
  const goBack = () => {
    setOpen(null)
    setCame('back')
  }

  return (
    <div
      ref={root}
      role="dialog"
      aria-label={labels.filters}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        onClose?.()
      }}
      className="flex w-80 max-w-full flex-col gap-3 rounded-xl border border-border bg-surface p-3 shadow-(--shadow-pop) outline-none"
    >
      {two && group ? (
        <div
          data-level="filter"
          className="level-in flex flex-col gap-2 motion-reduce:animate-none"
        >
          <Button variant="quiet" size="small" className="self-start" onClick={goBack}>
            {DataIcons.chevronLeft}
            {labels.filtersBack}
          </Button>
          <FilterGroup
            group={group}
            draft={draft}
            onDraft={change}
            counts={counts}
            labels={labels}
            title
          />
        </div>
      ) : (
        <div
          data-level="index"
          className={`${came === 'back' ? 'level-back' : ''} flex flex-col gap-3 motion-reduce:animate-none`}
        >
          {two ? (
            <FilterIndex
              config={config}
              draft={draft}
              labels={labels}
              onOpen={(id) => {
                setOpen(id)
                setCame('in')
              }}
            />
          ) : (
            groups.map((each) => (
              <FilterGroup
                key={each.id}
                group={each}
                draft={draft}
                onDraft={change}
                counts={counts}
                labels={labels}
                title
              />
            ))
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <Button variant="quiet" size="small" onClick={() => setDraft({})}>
          {labels.clearFilters}
        </Button>
        <Button size="small" onClick={() => onApply(effective)}>
          {labels.showResults(draftTotal?.(effective))}
        </Button>
      </div>
    </div>
  )
}
