import type { MouseEvent } from 'react'

// Whether a click on a link of the menu is for the router. One with a modifier, or of another button, is the browser's:
// another tab.
export const opensHere = (event: MouseEvent) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
