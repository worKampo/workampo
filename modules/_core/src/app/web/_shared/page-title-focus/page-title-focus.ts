import type { AnyRouter } from '@tanstack/react-router'

// The page's title as a place for the focus: where it goes when the page changes, and when what held it leaves the
// page (after «Desactivar» or «Reactivar» the list's filter hides the row, the record closes).
export function pageTitle() {
  const title =
    document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('h1')
  if (title) title.tabIndex = -1

  return title
}

// After the list is read again: only when the focus was lost, never taking it from where the person moved it. `nearer`
// is a better place than the title, if it is still there.
export function focusTitleIfLost(nearer?: () => HTMLElement | null) {
  requestAnimationFrame(() => {
    const active = document.activeElement
    if (active && active !== document.body && active.isConnected) return
    const place = nearer?.() ?? pageTitle()
    place?.focus()
  })
}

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

    // What held the focus on the page before: typing in the new one navigates too, and would overwrite it.
    const left = before
    // Gone before the frames below (the app was closed): the title there by then is not the one this was for.
    const page = document.querySelector('main') ?? pageTitle()
    // A drawer or side menu that goes away gives the focus back to its opener after the paint, so the next frame. Both
    // waits are frames: they end with the window, and a timer would not.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!page?.isConnected || isPlacedByPage(left)) return
        // Without scrolling: Back keeps the place the page was at.
        pageTitle()?.focus({ preventScroll: true })
      }),
    )
  })
}

// The page put the focus somewhere on purpose: a field, or the drawer its address opens.
function isPlacedByPage(before: Element | null) {
  const active = document.activeElement

  return active !== before && Boolean(active?.closest('main *, dialog'))
}
