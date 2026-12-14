import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { type ComponentProps, useContext } from 'react'
import { cx } from '../../_shared/cx'
import { MenuContext, MenuScopeContext } from './menu-context'

// docs/design/components.md, "Popover and menu": surface, radius 12, padding 4, min width 200.
export function MenuContent({
  className,
  sideOffset = 4,
  align = 'end',
  ...props
}: ComponentProps<typeof DropdownMenu.Content>) {
  const menu = useContext(MenuContext)
  const scope = useContext(MenuScopeContext)

  return (
    <DropdownMenu.Portal container={scope.container}>
      <DropdownMenu.Content
        side={scope.side}
        sideOffset={sideOffset}
        align={align}
        collisionPadding={8}
        onFocus={(event) => {
          // Preventing the content's own focus skips Radix's move to the first item.
          if (!menu?.focusLast.current || event.target !== event.currentTarget) return
          menu.focusLast.current = false
          event.preventDefault()
          const items = event.currentTarget.querySelectorAll<HTMLElement>(
            '[role="menuitem"]:not([data-disabled]), [role="menuitemradio"]:not([data-disabled])',
          )
          items[items.length - 1]?.focus()
        }}
        className={cx(
          'z-50 min-w-50 max-w-(--radix-dropdown-menu-content-available-width) rounded-xl border border-border bg-surface p-1 shadow-(--shadow-pop) motion-safe:data-[side=bottom]:animate-unfold motion-safe:data-[side=top]:animate-rise',
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  )
}
