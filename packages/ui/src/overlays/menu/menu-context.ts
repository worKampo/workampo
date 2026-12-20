import { createContext, type RefObject } from 'react'

// Radix opens on ArrowDown but not ArrowUp; the WAI-ARIA menu button opens on the last item with it.
export type MenuContextValue = { focusLast: RefObject<boolean>; open: () => void }
export const MenuContext = createContext<MenuContextValue | null>(null)
