import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'
import { cx } from '../../../../_shared/cx'

// A group's name inside a menu, not an item: «Legal».
export function MenuLabel({ className, ...props }: ComponentProps<typeof DropdownMenu.Label>) {
  return (
    <DropdownMenu.Label
      className={cx('px-2.5 py-1.5 text-xs font-medium text-text-2', className)}
      {...props}
    />
  )
}
