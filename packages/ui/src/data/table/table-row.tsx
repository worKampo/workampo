import type { ReactNode } from 'react'
import { cx } from '../../_shared/cx'
import type { ListColumn } from '../config/list-config'
import { DataIcons } from '../data-icons'
import type { DataListLabels } from '../data-list.types'
import type { Line } from './table-rows'
import { SelectBox } from './table-select'

type TableRowProps<Row> = {
  line: Line<Row>
  columns: ListColumn<Row>[]
  labels: DataListLabels
  name: string
  // Undefined: the list does not select.
  selected: boolean | undefined
  onSelect: (checked: boolean) => void
  flash: boolean
  removing: boolean
  // Undefined outside the tree.
  onToggle?: (() => void) | undefined
}

// What a kept row says under its name when it no longer matches.
export function rowNote<Row>(line: Line<Row>, labels: DataListLabels): ReactNode {
  if (!line.mark) return null

  return (
    <span className="mt-0.5 block text-xs font-normal text-warn-text">
      {line.mark === 'filters' ? labels.notMatchFilters : labels.notMatchSearch}
    </span>
  )
}

type Marks<Row> = {
  line: Line<Row>
  flash: boolean
  removing: boolean
  selected?: boolean | undefined
}

// The marks a row and a card share: the flash, the amber of a kept row that no longer matches, the fold.
export function rowClass<Row>({ line, flash, removing, selected }: Marks<Row>) {
  const off = line.mark !== null

  return cx(
    selected ? 'bg-muted' : off && 'bg-warn-bg',
    flash && line.kept && (off ? 'row-flash-warn' : 'row-flash'),
    removing && 'row-fold',
    line.anc && 'text-text-3',
  )
}

function BranchToggle<Row>(
  props: Pick<TableRowProps<Row>, 'line' | 'labels' | 'name' | 'onToggle'>,
) {
  const { line, labels, name, onToggle } = props
  if (line.kids === 0) return <span className="inline-block size-6 shrink-0" aria-hidden="true" />

  return (
    <button
      type="button"
      aria-expanded={line.open}
      aria-label={line.open ? labels.treeClose(name) : labels.treeOpen(name)}
      onClick={onToggle}
      className="inline-flex size-6 shrink-0 items-center justify-center rounded text-text-2 hover:bg-surface-hover hover:text-text"
    >
      <span className={cx('transition-transform', line.open && 'rotate-90')}>
        {DataIcons.treeToggle}
      </span>
    </button>
  )
}

// The table's cells carry the row lines: its sticky head needs separate borders, where a row draws none.
const td = 'border-t border-muted px-3 py-2 group-first/row:border-t-0'

export function TableRow<Row>(props: TableRowProps<Row>) {
  const { line, columns, labels, name, selected, onSelect, flash, removing, onToggle } = props
  const inTree = onToggle !== undefined

  return (
    <tr
      data-depth={line.depth}
      data-flash={flash && line.kept ? 'true' : undefined}
      data-removing={removing ? 'true' : undefined}
      aria-selected={selected}
      className={cx(
        'group/row',
        line.mark ? 'hover:bg-warn-bg' : 'hover:bg-surface-hover',
        rowClass({ line, flash, removing, selected }),
      )}
    >
      {selected !== undefined && (
        <td className={cx(td, 'w-10')}>
          <SelectBox label={labels.selectRow(name)} checked={selected} onChange={onSelect} />
        </td>
      )}
      {columns.map((column, index) => (
        <td key={column.id} className={cx(td, 'align-middle text-sm text-text-1')}>
          {index === 0 && inTree ? (
            <div
              className="flex items-center gap-1"
              style={{ paddingInlineStart: `${line.depth * 1.25}rem` }}
            >
              <BranchToggle line={line} labels={labels} name={name} onToggle={onToggle} />
              <div className="min-w-0">
                {column.cell(line.row)}
                {rowNote(line, labels)}
              </div>
            </div>
          ) : (
            <>
              {column.cell(line.row)}
              {index === 0 && rowNote(line, labels)}
            </>
          )}
        </td>
      ))}
    </tr>
  )
}
