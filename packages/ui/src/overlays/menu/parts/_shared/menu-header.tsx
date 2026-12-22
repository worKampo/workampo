import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../../../_shared/cx'

// Not an item: who the menu is for. With `avatar` and `secondary` it lays out the avatar, the name (the
// children) and a quieter line such as the email and, under it, a third (my role there), each on one truncated line that follows its own direction.
export function MenuHeader({
  className,
  avatar,
  secondary,
  tertiary,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.Label> & {
  avatar?: ReactNode
  secondary?: ReactNode
  tertiary?: ReactNode
}) {
  return (
    <DropdownMenu.Label
      className={cx(
        'px-2.5 py-2 text-body font-medium text-text',
        !!avatar && 'flex items-center gap-2.5',
        className,
      )}
      {...props}
    >
      {avatar ? (
        <>
          {avatar}
          <div className="w-0 min-w-0 grow">
            <div dir="auto" className="truncate">
              {children}
            </div>
            {secondary && (
              <div dir="auto" className="truncate text-xs font-normal text-text-2">
                {secondary}
              </div>
            )}
            {tertiary && (
              <div dir="auto" className="truncate text-xs font-normal text-text-2">
                {tertiary}
              </div>
            )}
          </div>
        </>
      ) : (
        children
      )}
    </DropdownMenu.Label>
  )
}
