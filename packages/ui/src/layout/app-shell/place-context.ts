import { createContext } from 'react'

// The sidebar, the rail and the side menu render the same slots; each tells its pieces how to show.
// `menu` is the side menu of tablet and phone: 44 px controls, no mouse peek.
export type Place = { rail: boolean; menu?: boolean; onNavigate?: () => void }

export const PlaceContext = createContext<Place>({ rail: false })

// What the menus of the top row need from the place that holds them: the dialog they portal into in the side
// menu, the callback that keeps the floating rail open in the sidebar. The top row sets only their side.
export type MenuHost = { container?: HTMLElement | null; onOpenChange?: (open: boolean) => void }

export const MenuHostContext = createContext<MenuHost>({})
