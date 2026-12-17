import type { ReactNode } from 'react'

export type AppShellLabels = {
  skipToContent: string
  navigation: string
  openNav: string
  closeNav: string
  navDialog: string
  /** The header button of the pinned sidebar: «Soltar menú lateral». */
  unpin: string
  /** The key of the shortcut as text («Ctrl \»); a Mac reads «⌘ \» whatever this says. */
  shortcut: string
  expand: string
  pin: string
}

export type Slots = {
  /** The header: the company alone. */
  company: ReactNode
  /** The Inicio link, at the start of the top row. */
  home?: ReactNode
  /** The ⓘ button, between the notifications and the search at the end of the top row. */
  tools?: ReactNode
  nav: ReactNode
  /** The foot: the account, with `recent` above it. */
  user: ReactNode
  /** «Recientes»: a `RecentSection`, above the account in the foot; not on the rail. */
  recent?: ReactNode
  search?: ReactNode
  notifications?: ReactNode
}
