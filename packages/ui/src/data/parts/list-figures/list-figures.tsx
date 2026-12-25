import type { ListPage } from '@workampo/protocol/list-query'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { cx } from '../../../_shared/cx'
import { useWide } from '../../../_shared/use-wide'
import type { ListConfig } from '../../config/_shared/list-config'
import { resolveListConfig } from '../../config/list-config-defaults/list-config-defaults'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { viewState, withFilters } from '../../state/list-state/list-state'
import { figureChosen, figureValue } from './list-figures.figure-value'

export type ListFiguresProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  data: ListPage<Row> | undefined
  // The block unfolds and folds with the page's preference; drawn open when the page gives no `open`.
  open?: boolean | undefined
}

// Matches `--motion-section`: how long the cards stay mounted while they fold.
const FOLD_MS = 150

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

const COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
}

// docs/design/patterns.md, "Lists", Figures: shortcuts to views, a radio group with one tab stop; none below 1024 px.
export function ListFigures<Row>({
  config,
  state,
  onStateChange,
  labels,
  data,
  open = true,
}: ListFiguresProps<Row>) {
  const wide = useWide()
  const group = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(open)
  // The cards mount folded and open one frame later, so the unfold has something to start from.
  const [entered, setEntered] = useState(open)
  const { figures = [], views } = resolveListConfig(config)

  useEffect(() => {
    if (!open) {
      setEntered(false)
      const timer = window.setTimeout(() => setMounted(false), FOLD_MS)

      return () => window.clearTimeout(timer)
    }
    setMounted(true)
    const frame = window.requestAnimationFrame(() => setEntered(true))

    return () => window.cancelAnimationFrame(frame)
  }, [open])

  if (!wide || figures.length === 0 || !mounted) return null

  const chosenIndex = figures.findIndex((figure) => figureChosen(config, { figure, state }))
  const stop = Math.max(0, chosenIndex)
  const choose = (index: number) => {
    const figure = figures[index]
    if (!figure) return
    // On a list with views a figure is one of them: choosing it leaves the rest as the table opens.
    const view = views?.find((candidate) => candidate.id === figure.id)
    onStateChange(view ? viewState(config, view) : withFilters(state, { ...figure.set }))
  }
  // Arrows move the choice and the focus; the one tab stop is the chosen figure, or the first.
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const step = STEP[event.key]
    if (!step) return
    event.preventDefault()
    const rtl = group.current && getComputedStyle(group.current).direction === 'rtl'
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
    const sign = rtl && horizontal ? -step : step
    const next = (index + sign + figures.length) % figures.length
    const target = group.current?.children[next]
    if (target instanceof HTMLElement) target.focus()
    choose(next)
  }

  return (
    <div inert={!open} data-open={open && entered ? '' : undefined} className="nav-section-fold">
      <div className="-m-1 min-h-0 overflow-hidden p-1 pb-7">
        <div
          ref={group}
          role="radiogroup"
          aria-label={labels.figures}
          className={cx('grid gap-4', COLUMNS[figures.length] ?? 'grid-cols-4')}
        >
          {figures.map((figure, index) => {
            const chosen = index === chosenIndex

            return (
              // biome-ignore lint/a11y/useSemanticElements: a card button in a radio group; an input cannot hold the card
              <button
                key={figure.id}
                type="button"
                role="radio"
                aria-checked={chosen}
                tabIndex={index === stop ? 0 : -1}
                className={cx(
                  'flex flex-col gap-1 rounded-lg border bg-surface p-4 text-start hover:bg-surface-hover',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
                  chosen ? 'border-text' : 'border-border',
                )}
                onClick={() => choose(index)}
                onKeyDown={(event) => onKeyDown(event, index)}
              >
                {figure.badge ?? (
                  <span
                    className={cx('text-body text-text-2', chosen && 'font-semibold text-text')}
                  >
                    {figure.label}
                  </span>
                )}
                <span className="text-2xl font-semibold tracking-tight text-text">
                  {figureValue(figure, data) ?? '—'}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
