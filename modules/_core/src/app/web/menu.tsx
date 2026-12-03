import type { createLink } from '@tanstack/react-router'
import type { NavItem } from '@workampo/ui/layout'
import type { ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { coreModule } from '#module'

// The shell's link, given to each section: the layout stays out of the entry bundle, which mounts the menu.
export type NavLink = ReturnType<typeof createLink<typeof NavItem>>

// A module's part of the company menu (ADR-0079): apps/web mounts one per module, in order.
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
      icon={<HomeIcon />}
      label={t('shell.home')}
      activeOptions={{ exact: true }}
      activeProps={{ current: true }}
    />
  )
}

export const coreMenu: MenuSection = { module: coreModule.id, Items: CoreItems }

function HomeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      width={16}
      height={16}
    >
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
    </svg>
  )
}
