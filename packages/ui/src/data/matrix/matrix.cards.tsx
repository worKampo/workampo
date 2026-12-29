import { useId } from 'react'
import { CardList } from '../../content/list-row/list-row.card-list'
import { Segmented } from '../../forms/segmented/segmented'
import { DataIcons } from '../data-icons'
import type { MatrixCell, MatrixLabels, MatrixProps } from './matrix.types'

function cellMark(cell: MatrixCell | undefined, labels: MatrixLabels) {
  if (cell === 'yes')
    return (
      <span role="img" aria-label={labels.yes} className="mt-0.5 text-pos">
        {DataIcons.check}
      </span>
    )
  // Its text says it.
  if (typeof cell === 'object')
    return <span className="mt-0.5 text-text-2">{DataIcons.halfCircle}</span>

  return (
    <span role="img" aria-label={labels.no} className="mt-0.5 text-text-3">
      {DataIcons.x}
    </span>
  )
}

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
      {groups.map((group) => (
        <section
          key={group.id}
          aria-labelledby={`${id}-${group.id}`}
          className="flex flex-col gap-3"
        >
          <h2 id={`${id}-${group.id}`} className="text-sm font-semibold text-text">
            {group.name}
          </h2>
          <CardList>
            {group.rows.map((row) => {
              const cell = row.cells[column]

              return (
                <li key={row.id} className="flex items-start gap-2.5 p-3 text-sm text-text-1">
                  {cellMark(cell, labels)}
                  <div className="min-w-0 flex-1">
                    {row.label}
                    {typeof cell === 'object' && (
                      <span className="block text-xs text-text-2">{cell.text}</span>
                    )}
                    {row.note && <span className="block text-xs text-text-2">{row.note}</span>}
                  </div>
                </li>
              )
            })}
          </CardList>
        </section>
      ))}
    </div>
  )
}
