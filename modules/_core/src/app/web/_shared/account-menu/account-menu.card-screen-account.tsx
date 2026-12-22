import { lazy, Suspense } from 'react'
import type { useSignOut } from '#app/use-cases/access/session/sign-out/sign-out.hook'

type Menu = typeof import('./account-menu').AccountMenu

// Lazy to keep the menu and its tooltip out of the initial bundle of the card screens; the slot keeps
// its height meanwhile, as it does while `me` loads.
const load = () => import('./account-menu').then(({ AccountMenu }) => AccountMenu)
const LazyMenu = lazy(() => load().then((component) => ({ default: component })))
let loaded: Menu | undefined

// The routes await it with their page, so the avatar renders with the card, with no Suspense tick.
export const preloadAccountMenu = () =>
  load().then((component) => {
    loaded = component
  })

export function CardScreenAccount({ signOut }: { signOut: ReturnType<typeof useSignOut> }) {
  const Menu = loaded ?? LazyMenu

  return (
    <Suspense fallback={null}>
      <Menu bar signOut={signOut} />
    </Suspense>
  )
}
