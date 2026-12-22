import type { MouseEvent } from 'react'
import type { CompanySwitcherRow } from '../../company-switcher.types'

// The main button with no modifier: Ctrl, Shift, the middle button and the like open the link elsewhere.
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

// Choosing the company one is already in only closes: a plain click never reaches the link, while a click
// with a modifier still opens it in another tab.
export const stayOnCurrent = (row: CompanySwitcherRow, event: MouseEvent<HTMLAnchorElement>) => {
  if (row.current && isPlainClick(event)) event.preventDefault()
  else row.onClick?.(event)
}
