import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useMemo, useRef } from 'react'
import { UnitPickerRow } from './unit-picker.row'
import { UnitPickerSearch } from './unit-picker.search'
import {
  chosenAboveOf,
  type Folds,
  searchText,
  shownRows,
  treeRows,
  type Unit,
  unfolding,
} from './unit-picker.tree'

// What is open of the picker: the search box, the no-match line and the options as a radio group named by the
// search label.
export function UnitPickerList<T extends Unit & { note?: string | undefined }>({
  options,
  value,
  onChoose,
  labels,
  query,
  onQuery,
  folds,
  onFold,
}: {
  options: T[]
  value: string | undefined
  onChoose: (id: string) => void
  labels: {
    search: string
    noMatch: string
    fold: (name: string) => string
    unfold: (name: string) => string
  }
  query: string
  onQuery: (query: string) => void
  folds: Folds
  onFold: (id: string, unfolded: boolean) => void
}) {
  const rows = useMemo(() => treeRows(options), [options])
  const needle = searchText(query)
  const shown = shownRows({ rows, needle, folds, chosenId: value })
  const isUnfolded = unfolding(folds, chosenAboveOf(rows, value))
  const list = useRef<HTMLDivElement>(null)

  // ↓ in the box: the chosen option when it is shown, else the first one.
  const toList = () => {
    const target =
      list.current?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ??
      list.current?.querySelector<HTMLElement>('[role="menuitemradio"]')
    target?.focus()
  }

  return (
    <>
      <UnitPickerSearch label={labels.search} value={query} onChange={onQuery} onDown={toList} />
      {/* Mounted with the box, so a screen reader hears it appear while the focus stays in the box. */}
      <p
        role="status"
        className={needle && !shown.length ? 'px-2.5 py-3 text-body text-text-2' : 'sr-only'}
      >
        {needle && !shown.length ? labels.noMatch : null}
      </p>
      <DropdownMenu.RadioGroup
        ref={list}
        value={value ?? ''}
        onValueChange={onChoose}
        aria-label={labels.search}
        className="menu-list-height min-h-0 overflow-y-auto"
      >
        {shown.map((row) => {
          const { option } = row
          const unfolded = isUnfolded(row)
          const folding =
            !needle && option.depth > 0 && row.hasUnits
              ? {
                  unfolded,
                  set: (next: boolean) => onFold(option.id, next),
                  action: (unfolded ? labels.fold : labels.unfold)(option.name),
                }
              : undefined
          return (
            <UnitPickerRow
              key={option.id}
              option={option}
              flat={!!needle}
              sub={option.note ?? (needle && option.depth > 1 ? option.path : undefined)}
              folding={folding}
            />
          )
        })}
      </DropdownMenu.RadioGroup>
    </>
  )
}
