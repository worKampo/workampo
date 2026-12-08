import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { type ComponentProps, type KeyboardEvent, useContext } from 'react'
import { MenuContext } from './menu-context'

export function MenuTrigger({ onKeyDown, ...props }: ComponentProps<typeof DropdownMenu.Trigger>) {
  const menu = useContext(MenuContext)

  return (
    <DropdownMenu.Trigger
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(event)
        if (event.key !== 'ArrowUp' || !menu) return
        event.preventDefault()
        menu.focusLast.current = true
        menu.open()
      }}
      {...props}
    />
  )
}
