import type { MouseEvent } from 'react'
import type { CompanySwitcherRow } from '../company-switcher.types'

// Choosing the company one is already in only closes: the click never reaches the link.
export const stayOnCurrent = (row: CompanySwitcherRow, event: MouseEvent<HTMLAnchorElement>) => {
  if (row.current) event.preventDefault()
  else row.onClick?.(event)
}
