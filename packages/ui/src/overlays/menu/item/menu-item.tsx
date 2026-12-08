import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'
import { cx } from '../../../_shared/cx'
import { menuItemClassName } from './menu-item-class'

// A busy item is disabled so a second select cannot run its action again; the menu stays open.
// `quiet` is for the small print at the end of a menu, such as the app's version.
export function MenuItem({
  className,
  busy = false,
  quiet = false,
  disabled,
  ...props
}: ComponentProps<typeof DropdownMenu.Item> & { busy?: boolean; quiet?: boolean }) {
  return (
    <DropdownMenu.Item
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cx(menuItemClassName, quiet && 'text-xs text-text-2', className)}
      {...props}
    />
  )
}
