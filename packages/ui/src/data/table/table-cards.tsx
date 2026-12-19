import { cx } from '../../_shared/cx'
import type { ResolvedListConfig } from '../config/list-config'
import type { DataListLabels } from '../data-list.types'
import { rowClass, rowNote } from './table-row'
import type { Line } from './table-rows'
import { SelectBox } from './table-select'

type TableCardsProps<Row> = {
  config: ResolvedListConfig<Row>
  lines: Line<Row>[]
  labels: DataListLabels
  selected: string[] | undefined
  onToggle: (id: string, checked: boolean) => void
  flash: boolean
  removing: string[]
  underBar: boolean
}

// The rows on touch: one card each, in the table's order, with the same marks.
export function TableCards<Row>(props: TableCardsProps<Row>) {
  const { config, lines, labels, selected, onToggle, flash, removing, underBar } = props
  const first = config.columns[0]

  return (
    <ul
      className={cx(
        'divide-y divide-muted overflow-clip rounded-lg border border-border bg-surface',
        underBar && 'rounded-t-none border-t-0',
      )}
    >
      {lines.map((line) => (
        <li
          key={line.id}
          data-depth={line.depth}
          data-flash={flash && line.kept ? 'true' : undefined}
          data-removing={removing.includes(line.id) ? 'true' : undefined}
          className={cx(
            'flex items-start gap-3 p-3',
            rowClass({
              line,
              flash,
              removing: removing.includes(line.id),
              selected: selected?.includes(line.id),
            }),
          )}
        >
          {selected && (
            <SelectBox
              label={labels.selectRow(config.rowName?.(line.row) ?? line.id)}
              checked={selected.includes(line.id)}
              onChange={(checked) => onToggle(line.id, checked)}
            />
          )}
          <div className="min-w-0 flex-1">
            {config.card ? config.card(line.row) : first?.cell(line.row)}
            {rowNote(line, labels)}
          </div>
        </li>
      ))}
    </ul>
  )
}
