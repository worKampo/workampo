import { useId } from 'react'
import { Segmented } from '../../forms/segmented/segmented'
import { MatrixList } from './matrix.list'
import type { MatrixProps } from './matrix.types'

// On touch: one column at a time, chosen above.
export function MatrixCards({ columns, groups, labels, column, onColumnChange }: MatrixProps) {
  const id = useId()
  const description = columns.find((candidate) => candidate.id === column)?.description

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={labels.columns}
        options={columns.map(({ id: value, name }) => ({ value, name, label: name }))}
        value={column}
        onValueChange={onColumnChange}
        aria-describedby={description ? `${id}-description` : undefined}
        className="flex *:min-w-0 *:flex-1"
      />
      {description && (
        <p id={`${id}-description`} className="text-xs text-text-2">
          {description}
        </p>
      )}
      <MatrixList groups={groups} labels={labels} column={column} />
    </div>
  )
}
