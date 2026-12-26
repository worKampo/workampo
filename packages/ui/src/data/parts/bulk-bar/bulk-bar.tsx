import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../actions/button/button'
import { DeferredTooltip } from '../../../overlays/deferred-tooltip/deferred-tooltip'
import type { ListBulkAction, ListConfig } from '../../config/_shared/list-config'
import type { DataListLabels } from '../../data-list/data-list.types'

export type BulkBarProps<Row> = {
  config: ListConfig<Row>
  labels: DataListLabels
  selected: string[]
  onSelectedChange: (ids: string[]) => void
  // Called once the bar is gone after an action that had the focus inside it, so the page puts it somewhere (the
  // header checkbox) instead of letting it fall to the body.
  onRestoreFocus?: (() => void) | undefined
}

// docs/design/components.md, "Bulk bar": the count, the page's actions with text, then after a line the common ones,
// icon only with a tooltip. What an action returns stays chosen; nothing returned clears the selection. While one that
// waits is on its way it shows its spinner and the bar does nothing else; rows can still be chosen.
export function BulkBar<Row>({
  config,
  labels,
  selected,
  onSelectedChange,
  onRestoreFocus,
}: BulkBarProps<Row>) {
  const bar = useRef<HTMLElement>(null)
  const focusInside = useRef(false)
  const count = selected.length
  // The count fills in after the status is mounted, so a screen reader announces the first one too.
  const [announced, setAnnounced] = useState('')
  useEffect(() => {
    setAnnounced(count > 0 ? labels.selected(count) : '')
    if (count === 0 && focusInside.current) {
      focusInside.current = false
      onRestoreFocus?.()
    }
  }, [count, labels, onRestoreFocus])

  // What is chosen when an action that waits ends, which may not be what it was given.
  const latest = useRef({ selected, onSelectedChange })
  useEffect(() => {
    latest.current = { selected, onSelectedChange }
  })
  const [waiting, setWaiting] = useState<string | null>(null)

  if (count === 0 || !config.select) return null
  const { bulk, common = [] } = config.select
  const choose = (next: string[]) => {
    // Only the action that empties the selection owns the focus restore; any other emptying (a new query) does not.
    focusInside.current =
      next.length === 0 && (bar.current?.contains(document.activeElement) ?? false)
    latest.current.onSelectedChange(next)
  }
  const run =
    ({ id, act }: ListBulkAction) =>
    async () => {
      if (waiting !== null) return
      const given = selected
      const answer = act(given)
      if (!(answer instanceof Promise)) return choose(answer ?? [])
      setWaiting(id)
      try {
        const stays = (await answer) ?? []
        choose(latest.current.selected.filter((row) => !given.includes(row) || stays.includes(row)))
      } finally {
        setWaiting(null)
      }
    }
  const busy = ({ id }: ListBulkAction) => ({
    'aria-busy': waiting === id || undefined,
    'aria-disabled': waiting === id || undefined,
    // The one that waits keeps the focus; the others look off, as they are.
    disabled: waiting !== null && waiting !== id,
  })

  return (
    <section
      ref={bar}
      aria-label={labels.bulkActions}
      className="flex flex-wrap items-center gap-2 border-b border-border bg-surface py-2 pe-3 ps-4"
    >
      <span role="status" className="me-auto font-semibold text-text">
        {announced}
      </span>
      {bulk.map((action) => (
        <Button
          key={action.id}
          variant="secondary"
          size="small"
          onClick={run(action)}
          {...busy(action)}
        >
          {action.label}
        </Button>
      ))}
      {common.length > 0 && (
        <hr aria-orientation="vertical" className="h-5 w-px border-0 bg-border-hard" />
      )}
      {common.map((action) => (
        <DeferredTooltip key={action.id} content={action.label}>
          <Button
            variant="secondary"
            size="icon"
            aria-label={action.label}
            onClick={run(action)}
            {...busy(action)}
          >
            {/* The spinner takes the place of the icon. */}
            {waiting !== action.id && action.icon}
          </Button>
        </DeferredTooltip>
      ))}
    </section>
  )
}
