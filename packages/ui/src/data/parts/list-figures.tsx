import type { ListPage } from '@workampo/protocol/list-query'
import { cx } from '../../_shared/cx'
import { useWide } from '../../_shared/use-wide'
import type { ListConfig } from '../config/list-config'
import type { DataListLabels, ListState } from '../data-list.types'
import { withFilters } from '../state/list-state'
import { figureChosen, figureValue } from './figure-value'

export type ListFiguresProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  data: ListPage<Row> | undefined
}

const COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
}

// docs/design/patterns.md, "Lists", Figures: shortcuts to filters, a radio group; none below 1024 px.
export function ListFigures<Row>({
  config,
  state,
  onStateChange,
  labels,
  data,
}: ListFiguresProps<Row>) {
  const wide = useWide()
  const figures = config.figures ?? []
  if (!wide || figures.length === 0) return null

  return (
    <div
      role="radiogroup"
      aria-label={labels.figures}
      className={cx('grid gap-4', COLUMNS[figures.length] ?? 'grid-cols-4')}
    >
      {figures.map((figure) => {
        const chosen = figureChosen(config, { figure, f: state.f })

        return (
          // biome-ignore lint/a11y/useSemanticElements: a card button in a radio group; an input cannot hold the card
          <button
            key={figure.id}
            type="button"
            role="radio"
            aria-checked={chosen}
            className={cx(
              'flex flex-col gap-1 rounded-lg border bg-surface p-4 text-left hover:bg-surface-hover',
              chosen ? 'border-text' : 'border-border',
            )}
            onClick={() => onStateChange(withFilters(state, { ...figure.set }))}
          >
            {figure.badge ?? (
              <span className={cx('text-body text-text-2', chosen && 'font-semibold text-text')}>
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
  )
}
