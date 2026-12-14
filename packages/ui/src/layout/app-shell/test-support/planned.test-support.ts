import type { ComponentType, ReactNode } from 'react'

// Ticket #446: the pieces the first wave tests before they exist. Each loader imports its module at run
// time, so a missing module fails only the `it.fails` test that needs it (a static import would stop the
// whole file, and the type checker would reject it). The shapes below are the contract the tests rely on.
// When the implementer has built a piece, it turns its loader into a plain import here and keeps the type.

type Stay = (event: { preventDefault: () => void }) => void

// The Inicio pill of the top row: `aria-current="page"` and the active colour on its own page; icon only
// on the rail; 44 px in the side menu.
type HomeLinkProps = {
  href: string
  onClick?: Stay
  icon: ReactNode
  label: string
  current?: boolean
}

type SectionOption = { href: string; label: string; current?: boolean; onClick?: Stay }

// A section: a button with `aria-expanded` that opens and closes its options and never navigates. `options`
// are only the ones the person can open: with none, nothing is drawn. `open` is what the person decided
// (remembered); `undefined` means "open only when it holds the current page". A peek never calls
// `onOpenChange`. On the rail it is a link to its first option.
type NavSectionProps = {
  id: string
  icon: ReactNode
  label: string
  options: SectionOption[]
  open?: boolean | undefined
  onOpenChange?: (open: boolean) => void
}

// What the browser remembers of the menu, read synchronously at the first render, under the key
// `workampo:menu:<scope>`.
export type ShellMemory = {
  collapsed: boolean
  setCollapsed: (collapsed: boolean) => void
  open: Record<string, boolean>
  setOpen: (id: string, open: boolean) => void
}

// The pieces of ticket #446 that `renderShell` loads before drawing the planned shell.
export type Parts = {
  HomeLink: ComponentType<HomeLinkProps>
  NavSection: ComponentType<NavSectionProps>
  useShellMemory?: ((scope: string) => ShellMemory) | undefined
}

export const MEMORY_PREFIX = 'workampo:menu:'
export const OLD_SIDEBAR_KEY = 'workampo:sidebar'

export async function loadHomeLink() {
  const path = '../items/home-link'
  const module: { HomeLink: ComponentType<HomeLinkProps> } = await import(/* @vite-ignore */ path)
  return module.HomeLink
}

export async function loadNavSection() {
  const path = '../sections/nav-section'
  const module: { NavSection: ComponentType<NavSectionProps> } = await import(
    /* @vite-ignore */ path
  )
  return module.NavSection
}

export async function loadMemory() {
  const path = '../memory/use-shell-memory'
  const module: {
    useShellMemory: (scope: string) => ShellMemory
    clearShellMemory: () => void
  } = await import(/* @vite-ignore */ path)
  return module
}
