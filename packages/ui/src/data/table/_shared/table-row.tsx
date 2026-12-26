import type { ReactNode } from 'react'
import { cx } from '../../../_shared/cx'
import type { ListColumn } from '../../config/_shared/list-config'
import type { DataListLabels } from '../../data-list/data-list.types'
import { BranchToggle } from './table-branch'
import type { Line } from './table-rows'
import { SelectBox } from './table-select'

type TableRowProps<Row> = {
  line: Line<Row>
  columns: ListColumn<Row>[]
  labels: DataListLabels
  name: string
  // The search text, given to the cells.
  query: string
  // Undefined: the list does not select.
  selected: boolean | undefined
  onSelect: (checked: boolean) => void
  // Its record is open.
  open?: boolean
  flash: boolean
  removing: boolean
  // A reference, not a record: the page's background and no hover (`ListConfig.reference`).
  reference?: boolean | undefined
  // At the end of the row, in its own column. Undefined: the list has none.
  actions?: ((row: Row) => ReactNode) | undefined
  // Undefined outside the tree.
  onToggle?: (() => void) | undefined
  onOpen?: ((event: { target: EventTarget | null; currentTarget: Element }) => void) | undefined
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
    // The selection wins over the amber and the flash.
    !selected && flash && line.kept && (off ? 'row-flash-warn' : 'row-flash'),
    removing && 'row-fold',
    line.anc && 'text-text-3',
  )
}

// A reference row has the page's background and no hover; a kept row that no longer matches hovers amber.
function rowHover({ reference, warned }: { reference: boolean | undefined; warned: boolean }) {
  if (reference) return 'bg-chrome'

  return warned ? 'hover:bg-warn-bg' : 'hover:bg-surface-hover'
}

// While a row folds out its content collapses with its height: a grid row going from 1fr to 0fr (`.row-fold-cell`),
// since a fixed-size child (a checkbox, a button) does not shrink by itself.
export function foldCell(content: ReactNode, removing: boolean): ReactNode {
  if (!removing) return content

  return (
    <div className="row-fold-cell grid">
      <div className="min-h-0 overflow-hidden">{content}</div>
    </div>
  )
}

// The table's cells carry the row lines: its sticky head needs separate borders, where a row draws none.
const td = 'border-t border-muted px-3 py-2 group-first/row:border-t-0'

export function TableRow<Row>(props: TableRowProps<Row>) {
  const {
    line,
    columns,
    labels,
    name,
    query,
    selected,
    onSelect,
    open = false,
    flash,
    removing,
    reference,
    actions,
    onToggle,
    onOpen,
  } = props
  const inTree = onToggle !== undefined

  return (
    <tr
      data-row={line.id}
      data-depth={line.depth}
      data-flash={flash && line.kept && !selected ? 'true' : undefined}
      data-removing={removing ? 'true' : undefined}
      onClick={onOpen}
      aria-selected={selected}
      aria-current={open ? 'true' : undefined}
      aria-level={inTree ? line.depth + 1 : undefined}
      className={cx(
        'group/row',
        onOpen && 'cursor-pointer',
        rowHover({ reference, warned: line.mark !== null && !selected }),
        rowClass({ line, flash, removing, selected: selected || open }),
      )}
    >
      {selected !== undefined && (
        <td className={cx(td, 'w-10')}>
          {foldCell(
            <SelectBox label={labels.selectRow(name)} checked={selected} onChange={onSelect} />,
            removing,
          )}
        </td>
      )}
      {columns.map((column, index) => {
        const content = column.cell(line.row, query)
        const note = index === 0 ? rowNote(line, labels) : null
        const first = index === 0 && inTree
        const body = first ? (
          <div
            className="flex items-center gap-1"
            style={{ paddingInlineStart: `${line.depth * 1.25}rem` }}
          >
            <BranchToggle line={line} labels={labels} name={name} onToggle={onToggle} />
            <div className="min-w-0">
              {content}
              {note}
            </div>
          </div>
        ) : (
          <>
            {content}
            {note}
          </>
        )

        return (
          <td
            key={column.id}
            className={cx(
              td,
              'align-middle text-sm',
              !line.anc && 'text-text-1',
              column.sort === 'number' && 'text-end tabular-nums',
            )}
          >
            {foldCell(body, removing)}
          </td>
        )
      })}
      {actions && (
        <td className={cx(td, 'w-14 text-end align-middle')}>
          {foldCell(actions(line.row), removing)}
        </td>
      )}
    </tr>
  )
}
