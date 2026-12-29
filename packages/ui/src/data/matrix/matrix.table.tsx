import { cx } from '../../_shared/cx'
import { DataIcons } from '../data-icons'
import type { MatrixCell, MatrixLabels, MatrixProps } from './matrix.types'

const head = 'h-10 border-b border-border bg-table-head px-3 text-xs font-medium text-text-2'
const line = 'border-t border-muted px-3 py-2'

function cellContent(cell: MatrixCell | undefined, labels: MatrixLabels) {
  if (cell === 'yes')
    return (
      <span role="img" aria-label={labels.yes} className="inline-flex align-middle text-pos">
        {DataIcons.check}
      </span>
    )
  if (typeof cell === 'object') return <span className="text-xs text-text-2">{cell.text}</span>

  return (
    <span role="img" aria-label={labels.no} className="text-xs text-text-2">
      —
    </span>
  )
}

export function MatrixTable({ columns, groups, labels }: MatrixProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table aria-label={labels.rows} className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th scope="col" className={cx(head, 'text-start')}>
              {labels.rows}
            </th>
            {columns.map((column) => (
              <th key={column.id} scope="col" className={cx(head, 'w-37.5 text-center')}>
                {column.name}
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.id} className="group/area">
            <tr>
              <th
                scope="rowgroup"
                colSpan={columns.length + 1}
                className={cx(
                  line,
                  'bg-muted text-start font-semibold text-text group-first-of-type/area:border-t-0',
                )}
              >
                {group.name}
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className={cx(line, 'text-start font-normal text-text-1')}>
                  {row.label}
                  {row.note && <span className="block text-xs text-text-2">{row.note}</span>}
                </th>
                {columns.map((column) => (
                  <td key={column.id} className={cx(line, 'text-center')}>
                    {cellContent(row.cells[column.id], labels)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}
