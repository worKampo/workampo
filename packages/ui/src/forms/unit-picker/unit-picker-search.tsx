import type { KeyboardEvent } from 'react'
import { FormsIcons } from '../forms-icons'

// Inside the menu the letters belong to the box, not to the menu's typeahead: only Esc and Tab go on (they close it),
// and ↓ goes to the list.
export function UnitPickerSearch({
  label,
  value,
  onChange,
  onDown,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  onDown: () => void
}) {
  const keep = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      event.stopPropagation()
      onDown()
    } else if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation()
  }

  return (
    <div className="relative m-1 mb-1.5">
      {FormsIcons.search}
      <input
        type="search"
        data-unit-search=""
        aria-label={label}
        placeholder={label}
        value={value}
        autoComplete="off"
        dir="auto"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={keep}
        className="h-9 w-full rounded-lg border border-field-line bg-field-bg ps-9 pe-2.5 text-body text-text outline-none placeholder:text-text-3 focus-visible:border-ui focus-visible:shadow-(--shadow-field-focus) pointer-coarse:h-11 pointer-coarse:text-base"
      />
    </div>
  )
}
