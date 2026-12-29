import { useId } from 'react'
import { CardList } from '../../content/content'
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

// What one column allows, a card list per group: the matrix on touch, and on its own where only one column is told.
export function MatrixList({
  groups,
  labels,
  column,
  heading: Heading = 'h2',
}: Pick<MatrixProps, 'groups' | 'labels' | 'column'> & {
  // `h3` under a title that is already an `h2` (a dialog's).
  heading?: 'h2' | 'h3'
}) {
  const id = useId()

  return groups.map((group) => (
    <section key={group.id} aria-labelledby={`${id}-${group.id}`} className="flex flex-col gap-3">
      <Heading id={`${id}-${group.id}`} className="text-sm font-semibold text-text">
        {group.name}
      </Heading>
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
                {row.note && cell && cell !== 'no' && (
                  <span className="block text-xs text-text-2">{row.note}</span>
                )}
              </div>
            </li>
          )
        })}
      </CardList>
    </section>
  ))
}
