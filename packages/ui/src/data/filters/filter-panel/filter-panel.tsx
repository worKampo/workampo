import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { Button } from '../../../actions/actions'
import { copyFilters, effectiveFilters } from '../../config/_shared/filter-sets'
import type { ListConfig, ListView } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'
import { FilterGroup } from './filter-panel.filter-group'
import { FilterIndex } from './filter-panel.filter-index'
import { type Draft, isRange, isTwoLevels } from './filter-panel.filter-model'
import { reportHalfTyped } from './filter-panel.half-typed'

// docs/design/patterns.md, Lists, "Filters": a dialog with the draft in its hands. Three filters or fewer (and short
// groups): all in one level. Otherwise an index and one filter at a time, sliding. Nothing applies until «Mostrar».
export function FilterPanel<Row>({
  config,
  labels,
  f,
  view,
  counts,
  draftTotal,
  onApply,
  onClose,
  sheet = false,
}: {
  config: ListConfig<Row>
  labels: DataListLabels
  f: Draft
  // The view the table is in, when it has filters of its own: the panel says which, and goes back to them.
  view?: ListView | undefined
  counts?: Record<string, Record<string, number>> | undefined
  draftTotal?: ((f: Draft) => number | undefined) | undefined
  onApply: (f: Draft) => void
  onClose?: (() => void) | undefined
  // The touch sheet's frame: the panel fills it, with no box of its own.
  sheet?: boolean
}) {
  const [draft, setDraft] = useState<Draft>(() => structuredClone(f))
  const [round, setRound] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const [came, setCame] = useState<'in' | 'back' | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const groups = config.filters ?? []
  const two = isTwoLevels(config)
  const group = groups.find((candidate) => candidate.id === open)
  const effective = effectiveFilters(config, draft)
  const own = view ? effectiveFilters(config, view.set) : {}
  const ownGroups = groups.filter((each) => own[each.id]).map((each) => each.label)

  useEffect(() => root.current?.focus(), [])

  // A level change moves the focus: into the filter's back button, or back to the row that was pressed.
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (open !== null) {
      last.current = open
      root.current?.querySelector<HTMLElement>('[data-level="filter"] button')?.focus()
    } else if (last.current !== null) {
      root.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(last.current)}"]`)?.focus()
    }
  }, [open])

  const byArrow = useRef(false)
  const goBack = () => {
    setOpen(null)
    setCame('back')
  }
  const change = (next: Draft) => {
    setDraft(next)
    // One choice: picking is the whole job, so it goes back to the index. A range still needs its days, and the arrows
    // choose as they move: they stay, and Enter or Space goes back.
    if (two && group?.single && !isRange(group, next) && !byArrow.current) goBack()
  }

  return (
    <div
      ref={root}
      role="dialog"
      aria-label={labels.filters}
      aria-modal={sheet || undefined}
      tabIndex={-1}
      onKeyDown={(event) => {
        byArrow.current = event.key.startsWith('Arrow')
        if (two && group && !isRange(group, draft) && confirmsRadio(event)) {
          event.preventDefault()
          goBack()
        }
        if (event.key !== 'Escape') return
        event.stopPropagation()
        onClose?.()
      }}
      onKeyUp={() => {
        byArrow.current = false
      }}
      className={
        sheet
          ? 'flex w-full flex-col gap-3 p-4 outline-none'
          : 'flex w-80 max-w-full flex-col gap-3 rounded-xl border border-border bg-surface p-3 shadow-(--shadow-pop) outline-none'
      }
    >
      {/* On the line of the sheet's ×, so it lies over no filter. */}
      {sheet && <h2 className="pe-12 text-base font-semibold text-text">{labels.filters}</h2>}
      {view && (
        <p className="m-0 px-1 text-xs text-text-2">{labels.viewNote(view.label, ownGroups)}</p>
      )}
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
            ofView={own[group.id]}
            round={round}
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
                ofView={own[each.id]}
                round={round}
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
        <Button
          variant="quiet"
          size="small"
          onClick={() => {
            setDraft(copyFilters(view?.set ?? {}))
            setRound(round + 1)
          }}
        >
          {view ? labels.backToViewDraft : labels.clearFilters}
        </Button>
        <Button
          size="small"
          onClick={() => {
            if (!reportHalfTyped(root.current)) onApply(effective)
          }}
        >
          {labels.showResults(draftTotal?.(effective))}
        </Button>
      </div>
    </div>
  )
}

// Enter or Space on the option already chosen, which changes nothing by itself.
const confirmsRadio = ({ key, target }: KeyboardEvent) =>
  (key === 'Enter' || key === ' ') &&
  target instanceof HTMLInputElement &&
  target.type === 'radio' &&
  target.checked
