import type { AnyRoute } from '@tanstack/react-router'
import { type ComponentType, createElement } from 'react'

// Out of the signed-in shell's initial JS, which has a budget: the layout loads it with its own code, so it is
// there before any page inside waits. React's `lazy` would suspend on its first use even when already loaded.
let Loaded: ComponentType | undefined

// It never fails: without the skeleton a page waits with its place empty, but the menu and the pages open.
export async function loadPageLoading() {
  try {
    Loaded = (await import('./page-loading')).PageLoading
  } catch {}
}

export const PageLoading = () => Loaded && createElement(Loaded)

// Gives the pages of a layout, and those inside them, their own wait. Without one a page's wait goes up to the
// layout's, which covers the whole app, menu included.
export function withPageLoading<const TRoutes extends readonly AnyRoute[]>(routes: TRoutes) {
  for (const route of routes) {
    route.update({ pendingComponent: PageLoading, pendingMs: 300 })
    withPageLoading(Object.values((route.children ?? {}) as Record<string, AnyRoute>))
  }

  return routes
}
