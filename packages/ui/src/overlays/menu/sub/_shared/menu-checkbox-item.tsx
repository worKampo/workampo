import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../../../_shared/cx'
import { menuItemClassName } from '../../item/_shared/menu-item-class'
import { SubIcons } from '../sub-icons'

// An item that is on or off («Columnas visibles»): its icon, its label and the check at the end. The menu
// stays open so several can be chosen.
export function MenuCheckboxItem({
  className,
  icon,
  children,
  onSelect,
  ...props
}: ComponentProps<typeof DropdownMenu.CheckboxItem> & { icon?: ReactNode }) {
  return (
    <DropdownMenu.CheckboxItem
      className={cx(menuItemClassName, className)}
      onSelect={(event) => {
        event.preventDefault()
        onSelect?.(event)
      }}
      {...props}
    >
      {icon}
      <span className="grow">{children}</span>
      {/* The empty box keeps the labels aligned whether or not the item is checked. */}
      <span aria-hidden="true" className="size-4 shrink-0">
        <DropdownMenu.ItemIndicator>{SubIcons.check}</DropdownMenu.ItemIndicator>
      </span>
    </DropdownMenu.CheckboxItem>
  )
}
