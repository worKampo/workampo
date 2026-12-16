import { type KeyboardEvent, useMemo, useState } from 'react'
import type { CompanySwitcherRow } from './company-switcher.types'

// From this many companies the list has a search box.
const SEARCH_FROM = 8

// Case and accents do not matter: «CLINICA» finds «Clínica».
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()

export function useCompanyFilter(rows: CompanySwitcherRow[] | undefined) {
  const [query, setQuery] = useState('')
  const needle = fold(query.trim())
  const visible = useMemo(
    () => (needle ? rows?.filter((row) => fold(row.name).includes(needle)) : rows),
    [rows, needle],
  )

  // A list that shrinks under 8 while filtered keeps the box, so the filter can still be cleared.
  const searchable = (rows?.length ?? 0) >= SEARCH_FROM || query !== ''

  return { query, setQuery, visible, searchable }
}

// Inside a menu the letters belong to the box, not to the menu's typeahead: only the keys that leave it go on.
export function CompanySearch({
  label,
  value,
  onChange,
  onDown,
  captureKeys = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  onDown?: () => void
  captureKeys?: boolean
}) {
  const keep = (event: KeyboardEvent) => {
    if (!captureKeys) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      event.stopPropagation()
      onDown?.()
    } else if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation()
  }

  return (
    <input
      type="search"
      data-company-search=""
      aria-label={label}
      placeholder={label}
      value={value}
      autoComplete="off"
      dir="auto"
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={keep}
      className="h-9 w-full rounded-lg border border-border bg-bg px-2.5 text-body text-text outline-none placeholder:text-text-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui pointer-coarse:h-11"
    />
  )
}
