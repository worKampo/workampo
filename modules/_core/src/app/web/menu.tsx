import type { createLink } from '@tanstack/react-router'
import type { NavItem } from '@workampo/ui/layout'
import type { ComponentType } from 'react'
import { coreModule } from '#module'

// The shell's link, given to each section: the layout stays out of the entry bundle, which mounts the menu.
type NavLink = ReturnType<typeof createLink<typeof NavItem>>

// A module's part of the company menu (ADR-0097): apps/web mounts one per module, in order.
export type MenuSection = {
  module: string
  Items: ComponentType<{ slug: string; NavLink: NavLink }>
}

// Inicio is the top row's (the shell's `home`) and Empresa is the shell's section: the core has no other entries.
function CoreItems() {
  return null
}

export const coreMenu: MenuSection = { module: coreModule.id, Items: CoreItems }
