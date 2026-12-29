import type { AnyRouter } from '@tanstack/react-router'
import { pageTitle } from '../../page-title-focus/page-title-focus'

// Going to another page moves the focus to its title, so the keyboard starts there and a screen reader says where the
// person is (docs/design/patterns.md, "App shell"). In one place: no page has to remember it.
export function focusOnNavigation(router: AnyRouter) {
  let before: Element | null = null
  router.subscribe('onBeforeNavigate', () => {
    before = document.activeElement
  })

  // Once the page itself is painted, never its skeleton. The first load has no page before it.
  router.subscribe('onRendered', ({ fromLocation, pathChanged }) => {
    if (!fromLocation || !pathChanged) return

    // A drawer or side menu that goes away gives the focus back to its opener in an effect after the paint.
    requestAnimationFrame(() =>
      setTimeout(() => {
        // Without scrolling: Back keeps the place the page was at.
        if (!isPlacedByPage(before)) pageTitle()?.focus({ preventScroll: true })
      }),
    )
  })
}

// The page put the focus somewhere on purpose: a field, or the drawer its address opens.
function isPlacedByPage(before: Element | null) {
  const active = document.activeElement

  return active !== before && Boolean(active?.closest('main *, dialog'))
}
