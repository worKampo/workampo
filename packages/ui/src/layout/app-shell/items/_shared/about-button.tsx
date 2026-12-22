import { type ComponentProps, useContext } from 'react'
import { cx } from '../../../../_shared/cx'
import { Tooltip } from '../../../../overlays/tooltip/tooltip'
import { PlaceContext } from '../../app-shell.place-context'
import { iconButton } from '../../app-shell.styles'
import { AppShellIcons } from '../../app-shell-icons'

// The platform's entry of the top row: ⓘ, a menu about the app, not about the person or the company. An icon
// button whose tooltip is its name (the rail has none: it unfolds with the names; touch has none; nor has the side menu, where a tooltip would take the Esc that closes it).
export function AboutButton({
  label,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & { label: string }) {
  const { rail, menu = false } = useContext(PlaceContext)

  return (
    <Tooltip content={label} side="bottom" disabled={rail || menu} hideOnTouch>
      <button
        type="button"
        aria-label={label}
        className={cx(iconButton, 'aria-expanded:bg-nav-hover aria-expanded:text-text', className)}
        {...props}
      >
        {AppShellIcons.about}
      </button>
    </Tooltip>
  )
}
