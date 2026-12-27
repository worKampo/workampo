import { cx } from '../../_shared/cx'
import { DeferredTooltip } from '../../overlays/deferred-tooltip/deferred-tooltip'
import { ActionsIcons } from '../actions-icons'
import { Button } from '../button/button'

// Hidden it keeps its room, so nothing moves when it shows: with the pointer on its line (`group/copy`), with the
// focus in it, and always where there is no hover.
const REVEALED =
  'opacity-0 transition-opacity duration-120 group-hover/copy:opacity-100 group-focus-within/copy:opacity-100 has-focus-visible:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none'

// docs/design/components.md, "Copy button": a quiet icon button, the chain for a link and two sheets for a datum. It
// only calls onCopy; the clipboard and its toast belong to the app. `onHover`: an extra, seen only on its line.
export function CopyButton({
  label,
  onCopy,
  icon = 'link',
  onHover = false,
  className,
}: {
  label: string
  onCopy: () => void
  icon?: 'link' | 'data'
  onHover?: boolean
  className?: string
}) {
  const button = (
    <DeferredTooltip content={label}>
      <Button
        variant="quiet"
        size="icon"
        aria-label={label}
        onClick={onCopy}
        className={cx('text-text-1b', className)}
      >
        {ActionsIcons[icon]}
      </Button>
    </DeferredTooltip>
  )

  // The fade is on a wrapper: on the button its transition would override the press of btn-press (ticket 543).
  return onHover ? <span className={cx('inline-flex shrink-0', REVEALED)}>{button}</span> : button
}
