import type { ListPage } from '@workampo/protocol/list-query'
import { useLayoutEffect, useRef } from 'react'
import { cx } from '../../../_shared/cx'
import { useWide } from '../../../_shared/use-wide'
import { DeferredTooltip } from '../../../overlays/deferred-tooltip/deferred-tooltip'
import type { ListConfig } from '../../config/_shared/list-config'
import { resolveListConfig } from '../../config/list-config-defaults/list-config-defaults'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'
import { figureValue } from '../list-figures/list-figures.figure-value'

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
  const button = useRef<HTMLButtonElement>(null)
  const refocus = useRef(false)
  // The tooltip wraps the folded button only, so the swap remounts it: the focus of a press goes to the new one.
  useLayoutEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    button.current?.focus()
  }, [open])
  const { figures = [] } = resolveListConfig(config)
  if (!wide || figures.length === 0) return null

  const summary = figures
    .map((figure) => `${figure.label} ${figureValue(figure, data) ?? '—'}`)
    .join(' · ')
  const trigger = (
    <button
      ref={button}
      type="button"
      aria-expanded={open}
      className="inline-flex items-center gap-1 rounded-md text-text-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
      onClick={() => {
        refocus.current = true
        onOpenChange(!open)
      }}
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

  return open ? trigger : <DeferredTooltip content={labels.showFigures}>{trigger}</DeferredTooltip>
}
