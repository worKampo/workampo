import type { ParseKeys } from 'i18next'
import type { ComponentType } from 'react'

// What a route says about its page head, in `staticData` (ticket #359).
// help: the help article's key, optionally with a section ('team#roles'), or false for no help link.
// link: false for no copy-link button. tabs: the page's tabs; the first is the default.
// drawers: the drawers the page opens through `?<param>=`; help: their own key ('key', 'key#section',
// '#section' for the page's key with that section) or false for none; link: false for no copy-link button.
export type DrawerMeta = { param: string; help?: string | false; link?: false }

// The shape of the page while it arrives (ticket #718): its title, by the name the menu already has on screen, and
// what its list looks like. A page that says nothing gets a title's line and a card.
type LoadingMeta = { title: ParseKeys<['companies', 'backoffice']>; list: 'table' | 'tree' }

export type PageMeta = {
  loading?: LoadingMeta
  // The 403 of the place this route opens (its texts and its home link); the nearest ancestor's wins (ticket #103).
  forbidden?: ComponentType
  help?: string | false
  link?: false
  tabs?: readonly [string, ...string[]]
  drawers?: readonly DrawerMeta[]
}

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption extends PageMeta {}
}
