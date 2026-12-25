import { cx } from '../../_shared/cx'
import { buttonClassName } from '../../actions/button/button'
import { DeferredTooltip } from '../../overlays/deferred-tooltip/deferred-tooltip'
import { OverlaysIcons } from '../../overlays/overlays-icons'

// The X at the top right of a CardScreen opened from outside the app, a full navigation back to it.
// The last of the card's children, so the tab order starts with the card's task.
export function CardScreenClose({ href, label }: { href: string; label: string }) {
  return (
    <DeferredTooltip content={label}>
      <a
        href={href}
        aria-label={label}
        className={cx(
          buttonClassName({ variant: 'quiet', size: 'icon' }),
          'absolute end-3.5 top-3.5 text-text-1b pointer-coarse:end-2 pointer-coarse:top-2',
        )}
      >
        {OverlaysIcons.close}
      </a>
    </DeferredTooltip>
  )
}
