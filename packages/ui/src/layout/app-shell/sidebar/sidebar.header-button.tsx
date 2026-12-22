import type { Ref } from 'react'
import { cx } from '../../../_shared/cx'
import { Tooltip } from '../../../overlays/tooltip/tooltip'
import { iconButton } from '../app-shell.styles'
import type { AppShellLabels } from '../app-shell.types'
import { AppShellIcons } from '../app-shell-icons'
import { isMac } from './sidebar.shortcut'

export type HeaderButtonState = 'unpin' | 'pin' | 'expand'

// The one button at the end of the header: it changes with the state, so the focus stays on it. «Soltar» shows
// with the mouse over the sidebar or the focus inside (always on touch); «Fijar» on the floating rail;
// «Desplegar» (the rail where the mouse cannot hover) is hidden where it can.
export function HeaderButton({
  state,
  labels,
  onClick,
  buttonRef,
}: {
  state: HeaderButtonState
  labels: AppShellLabels
  onClick: () => void
  buttonRef: Ref<HTMLButtonElement>
}) {
  const mac = isMac()
  const name = {
    unpin: labels.unpin,
    pin: labels.pin,
    expand: labels.expand,
  }[state]
  const icon = { unpin: AppShellIcons.pinOff, pin: AppShellIcons.pin, expand: AppShellIcons.panel }[
    state
  ]
  const keys = mac ? '⌘ \\' : labels.shortcut

  return (
    <Tooltip content={`${name} · ${keys}`} side="bottom" hideOnTouch>
      <button
        ref={buttonRef}
        type="button"
        aria-label={name}
        aria-keyshortcuts={mac ? 'Meta+\\' : 'Control+\\'}
        onClick={onClick}
        className={cx(
          iconButton,
          state === 'expand' && 'can-hover:hidden',
          state === 'unpin' &&
            'can-hover:absolute can-hover:end-0 can-hover:opacity-0 can-hover:group-focus-within/sidebar:opacity-100 can-hover:group-hover/sidebar:opacity-100',
        )}
      >
        {icon}
      </button>
    </Tooltip>
  )
}
