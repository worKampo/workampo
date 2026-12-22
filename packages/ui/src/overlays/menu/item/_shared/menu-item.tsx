import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'
import { cx } from '../../../../_shared/cx'
import { menuItemBaseClassName, menuItemColour } from './menu-item-class'

// A busy item is disabled so a second select cannot run its action again; the menu stays open.
// `quiet` is for the small print at the end of a menu, such as the app's version; `danger` is for what turns something
// off or removes it (docs/design/components.md, "Popover and menu").
export function MenuItem({
  className,
  busy = false,
  quiet = false,
  danger = false,
  disabled,
  ...props
}: ComponentProps<typeof DropdownMenu.Item> & {
  busy?: boolean
  quiet?: boolean
  danger?: boolean
}) {
  let colour: keyof typeof menuItemColour = 'plain'
  if (quiet) colour = 'quiet'
  if (danger) colour = 'danger'
  return (
    <DropdownMenu.Item
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cx(menuItemBaseClassName, menuItemColour[colour], className)}
      {...props}
    />
  )
}
