import type { createLink } from '@tanstack/react-router'
import type { NavItem } from '@workampo/ui/layout'
import type { ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { coreModule } from '#module'
import { CoreMenuIcons } from './_shared/menu/core-menu-icons'

// The shell's link, given to each section: the layout stays out of the entry bundle, which mounts the menu.
type NavLink = ReturnType<typeof createLink<typeof NavItem>>

// A module's part of the company menu (ADR-0097): apps/web mounts one per module, in order.
export type MenuSection = {
  module: string
  Items: ComponentType<{ slug: string; NavLink: NavLink }>
}

function CoreItems({ slug, NavLink }: { slug: string; NavLink: NavLink }) {
  const { t } = useTranslation('companies')

  return (
    <NavLink
      to="/c/$slug"
      params={{ slug }}
      icon={CoreMenuIcons.home}
      label={t('shell.home')}
      activeOptions={{ exact: true }}
      activeProps={{ current: true }}
    />
  )
}

export const coreMenu: MenuSection = { module: coreModule.id, Items: CoreItems }
