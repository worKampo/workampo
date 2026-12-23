import { useId } from 'react'
import type { ListFilterGroup } from '../../config/_shared/list-config'
import { EMPTY_RANGE } from '../../state/list-state/list-state'
import { FIRST_YEAR, isHalfTyped } from './filter-panel.half-typed'

// The two days of a range, native date fields. Any of them may be empty, and none reaches past the other.
export function RangeFields({
  texts,
  value,
  onChange,
}: {
  texts: NonNullable<ListFilterGroup<never>['range']>
  value: string
  onChange: (value: string) => void
}) {
  const [from = '', to = ''] = value.split(EMPTY_RANGE)

  return (
    <div className="grid grid-cols-2 gap-2 px-1 pt-1">
      <Day
        label={texts.from}
        value={from}
        max={to}
        onChange={(day) => onChange(`${day}${EMPTY_RANGE}${to}`)}
      />
      <Day
        label={texts.to}
        value={to}
        min={from}
        onChange={(day) => onChange(`${from}${EMPTY_RANGE}${day}`)}
      />
    </div>
  )
}

function Day({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: string
  min?: string
  max?: string
  onChange: (day: string) => void
}) {
  const id = useId()

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs leading-4 font-medium text-text-1">
        {label}
      </label>
      <input
        id={id}
        type="date"
        defaultValue={value}
        min={min || `${FIRST_YEAR}-01-01`}
        max={max || undefined}
        // Left to the browser while it is typed: a year goes through 0002, and an incomplete day reads as empty.
        onChange={({ target }) => {
          if (!isHalfTyped(target)) onChange(target.value)
        }}
        className="h-9 w-full min-w-0 rounded-lg border border-field-line bg-field-bg px-2 text-body text-text hover:border-field-hover-border focus:border-ui focus:shadow-(--shadow-field-focus) focus:outline-hidden pointer-coarse:h-11 pointer-coarse:text-base"
      />
    </div>
  )
}
