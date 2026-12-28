// Moves the focus to `element`, also when it is only something to read: a line of a list, a block.
export function focusOn(element: Element | null | undefined) {
  if (!(element instanceof HTMLElement)) return
  if (element.tabIndex < 0) element.tabIndex = -1
  element.focus()
}
