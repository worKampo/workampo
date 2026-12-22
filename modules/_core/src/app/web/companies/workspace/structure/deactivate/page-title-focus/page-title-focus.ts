// After «Desactivar» or «Reactivar» the row or record that held the focus can leave the page (the list's filter
// hides it, the record closes): the focus would fall to the page body, so it goes to the page's title instead.
export function pageTitle() {
  const title =
    document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('h1')
  if (title) title.tabIndex = -1

  return title
}

// After the list is read again: only when the focus was lost, never taking it from where the person moved it.
export function focusTitleIfLost() {
  requestAnimationFrame(() => {
    const active = document.activeElement
    if (active && active !== document.body && active.isConnected) return
    pageTitle()?.focus()
  })
}
