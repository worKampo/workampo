import type { ReactNode } from 'react'
import { Button } from '../../../actions/button/button'
import { DeferredTooltip } from '../../../overlays/deferred-tooltip/deferred-tooltip'

// Icon only; at the ends it stays in the tab order but does nothing (`aria-disabled`). The tooltip is for a mouse.
export function PagerArrow({
  label,
  icon,
  disabled,
  tooltip,
  onClick,
}: {
  label: string
  icon: ReactNode
  disabled: boolean
  tooltip: boolean
  onClick: () => void
}) {
  const button = (
    <Button
      variant="secondary"
      size="icon"
      aria-label={label}
      aria-disabled={disabled ? 'true' : undefined}
      className="aria-disabled:cursor-not-allowed aria-disabled:text-text-3"
      onClick={() => {
        if (!disabled) onClick()
      }}
    >
      {icon}
    </Button>
  )

  return tooltip ? <DeferredTooltip content={label}>{button}</DeferredTooltip> : button
}
