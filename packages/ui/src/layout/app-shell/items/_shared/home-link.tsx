import type { ComponentProps, ReactNode } from 'react'
import { NavItem } from './nav-item'

// «Inicio», at the start of the top row: an item as any other, marked the same, that takes the row up to the tools.
// Routers wrap it (createLink(HomeLink)).
export function HomeLink(props: ComponentProps<typeof NavItem> & { icon: ReactNode }) {
  return <NavItem {...props} />
}
