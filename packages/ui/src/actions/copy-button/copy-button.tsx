import { cx } from '../../_shared/cx'
import { DeferredTooltip } from '../../overlays/deferred-tooltip/deferred-tooltip'
import { ActionsIcons } from '../actions-icons'
import { Button } from '../button/button'

// docs/design/components.md, "Copy button": the link icon, a quiet icon button. It only calls onCopy;
// the clipboard and its toast belong to the app.
export function CopyButton({
  label,
  onCopy,
  className,
}: {
  label: string
  onCopy: () => void
  className?: string
}) {
  return (
    <DeferredTooltip content={label}>
      <Button
        variant="quiet"
        size="icon"
        aria-label={label}
        onClick={onCopy}
        className={cx('text-text-1b', className)}
      >
        {ActionsIcons.link}
      </Button>
    </DeferredTooltip>
  )
}
