import type { ReactNode } from 'react'

export type AppShellLabels = {
  skipToContent: string
  navigation: string
  openNav: string
  closeNav: string
  navDialog: string
  collapse: string
  expand: string
  pin: string
}

export type Slots = {
  company: ReactNode
  nav: ReactNode
  user: ReactNode
  search?: ReactNode
  notifications?: ReactNode
}
