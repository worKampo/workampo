import type { ComponentProps } from 'react'
import { cx } from '../../../../_shared/cx'

// Text inside a menu that can be selected with the pointer to copy it; it is not an item and takes no focus.
export function MenuText({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      className={cx('m-0 px-2.5 py-1.5 text-xs break-all text-text-2 select-text', className)}
      {...props}
    />
  )
}
