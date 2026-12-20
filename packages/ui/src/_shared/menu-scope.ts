import type * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { type ComponentProps, createContext } from 'react'

// The app shell's menus: the side menu's <dialog> is modal, so content portalled outside it is inert. A drawer
// does the same for the menus and pickers inside it. Shared: the menus and the unit picker both read it.
export type MenuScopeValue = {
  container?: HTMLElement | null
  onOpenChange?: (open: boolean) => void
  side?: ComponentProps<typeof DropdownMenu.Content>['side']
}
export const MenuScopeContext = createContext<MenuScopeValue>({})
