import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'
import { cx } from '../../../../_shared/cx'

export function MenuSeparator({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Separator>) {
  return (
    <DropdownMenu.Separator className={cx('-mx-1 my-1 h-px bg-border', className)} {...props} />
  )
}
