import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'
import { cx } from '../../../../_shared/cx'
import { MenuIcon, type MenuIconName } from './menu-icon'
import { menuItemClassName } from './menu-item-class'

// An item that is a link to another site: it opens in its own tab, so the app keeps its state.
export function MenuLink({
  className,
  children,
  icon,
  ...props
}: Omit<ComponentProps<'a'>, 'target' | 'rel'> & { icon?: MenuIconName }) {
  return (
    <DropdownMenu.Item asChild>
      <a
        target="_blank"
        rel="noopener noreferrer"
        className={cx(menuItemClassName, className)}
        {...props}
      >
        {icon && <MenuIcon name={icon} />}
        <span className="min-w-0 grow truncate">{children}</span>
        <MenuIcon name="external" />
      </a>
    </DropdownMenu.Item>
  )
}
