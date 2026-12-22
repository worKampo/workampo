import type { ComponentProps } from 'react'
import { cx } from '../../../../_shared/cx'

// The mark of an item that is not there yet; the item itself is disabled.
export function MenuTag({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cx('ms-auto rounded-lg bg-surface-hover px-1.5 text-xs text-text-2', className)}
      {...props}
    />
  )
}
