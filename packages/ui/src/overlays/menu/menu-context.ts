import type * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { type ComponentProps, createContext, type RefObject } from 'react'

// Radix opens on ArrowDown but not ArrowUp; the WAI-ARIA menu button opens on the last item with it.
export type MenuContextValue = { focusLast: RefObject<boolean>; open: () => void }
export const MenuContext = createContext<MenuContextValue | null>(null)

// The app shell's menus: the side menu's <dialog> is modal, so content portalled outside it is inert.
export type MenuScopeValue = {
  container?: HTMLElement | null
  onOpenChange?: (open: boolean) => void
  side?: ComponentProps<typeof DropdownMenu.Content>['side']
}
export const MenuScopeContext = createContext<MenuScopeValue>({})
