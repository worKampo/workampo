import type { ListPage } from '@workampo/protocol/list-query'
import { cx } from '../../_shared/cx'
import { useWide } from '../../_shared/use-wide'
import { DeferredTooltip } from '../../overlays/deferred-tooltip'
import type { ListConfig } from '../config/list-config'
import { DataIcons } from '../data-icons'
import type { DataListLabels } from '../data-list.types'
import { figureValue } from './figure-value'

export type FiguresSummaryProps<Row> = {
  config: ListConfig<Row>
  labels: DataListLabels
  data: ListPage<Row> | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}

// The page's subtitle: folded, the summary of the figures and the arrow are one button; open, only «Ocultar cifras».
export function FiguresSummary<Row>({
  config,
  labels,
  data,
  open,
  onOpenChange,
}: FiguresSummaryProps<Row>) {
  const wide = useWide()
  const figures = config.figures ?? []
  if (!wide || figures.length === 0) return null

  const summary = figures
    .map((figure) => `${figure.label} ${figureValue(figure, data) ?? '—'}`)
    .join(' · ')
  const button = (
    <button
      type="button"
      aria-expanded={open}
      className="inline-flex items-center gap-1 rounded-md text-text-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
      onClick={() => onOpenChange(!open)}
    >
      {open ? labels.hideFigures : summary}
      <span
        aria-hidden="true"
        className={cx(
          'motion-safe:transition-transform motion-safe:duration-(--motion-section)',
          open ? '-rotate-90 rtl:rotate-90' : 'rotate-90 rtl:-rotate-90',
        )}
      >
        {DataIcons.chevronRight}
      </span>
    </button>
  )

  return open ? button : <DeferredTooltip content={labels.showFigures}>{button}</DeferredTooltip>
}
