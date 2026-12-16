import type { KeyboardEvent } from 'react'

// The side menu's rows answer the keys of the menu (ticket 447, comment «Teclado»): ↑ ↓, Home and End move
// between the rows, ↓ goes from the search box to the first row and ↑ from the first row back to it; Escape
// folds the rows with the focus back on the company, instead of closing the panel; Tab folds them and goes
// on. Enter is the link's own.
export function onDisclosureKey(
  event: KeyboardEvent<HTMLElement>,
  fold: (refocus: boolean) => void,
) {
  const box = event.currentTarget
  const rows = [...box.querySelectorAll<HTMLElement>('nav a')]
  const search = box.querySelector<HTMLElement>('[data-company-search]')
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    fold(true)
    return
  }
  if (event.key === 'Tab') {
    fold(false)
    return
  }
  const at = rows.indexOf(event.target as HTMLElement)
  // From the search box only ↓ leaves it, to the first row; on a row, each key moves among the rows.
  const fromSearch: Record<string, HTMLElement | undefined> = { ArrowDown: rows[0] }
  const fromRow: Record<string, HTMLElement | null | undefined> = {
    ArrowDown: rows[at + 1],
    ArrowUp: at === 0 ? search : rows[at - 1],
    Home: rows[0],
    End: rows.at(-1),
  }
  const next = event.target === search ? fromSearch[event.key] : at >= 0 && fromRow[event.key]
  if (!next) return
  event.preventDefault()
  next.focus()
}
