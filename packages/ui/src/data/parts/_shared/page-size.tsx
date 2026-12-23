import { useId } from 'react'
import { Select } from '../../../forms/select/select'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { withPageSize } from '../../state/list-state/list-state'

export const SIZES = [25, 50, 100]

// The rows of each page or each load. `label` is its accessible name.
export function PageSize({
  label,
  state,
  onStateChange,
  labels,
}: {
  label: string
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
}) {
  const id = useId()

  return (
    <>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <Select
        id={id}
        className="w-28"
        value={String(state.pageSize)}
        onChange={(event) => onStateChange(withPageSize(state, Number(event.target.value)))}
      >
        {SIZES.map((value) => (
          <option key={value} value={String(value)}>
            {labels.rows(value)}
          </option>
        ))}
      </Select>
    </>
  )
}
