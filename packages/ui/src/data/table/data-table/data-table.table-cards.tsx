import { cx } from '../../../_shared/cx'
import type { ResolvedListConfig } from '../../config/_shared/list-config'
import type { DataListLabels } from '../../data-list/data-list.types'
import { BranchToggle } from '../_shared/table-branch'
import { foldCell, rowClass, rowNote } from '../_shared/table-row'
import type { Line } from '../_shared/table-rows'
import { rowOpener } from '../_shared/table-rows'
import { SelectBox } from '../_shared/table-select'

type TableCardsProps<Row> = {
  config: ResolvedListConfig<Row>
  lines: Line<Row>[]
  labels: DataListLabels
  selected: string[] | undefined
  onToggle: (id: string, checked: boolean) => void
  flash: boolean
  removing: string[]
  underBar: boolean
  label: string
  query: string
  // Undefined outside the tree.
  onBranch?: ((id: string) => void) | undefined
  onRowOpen?: ((row: Row) => void) | undefined
  openId?: string | undefined
}

// The rows on touch: one card each, in the table's order, with the same marks.
export function TableCards<Row>(props: TableCardsProps<Row>) {
  const {
    config,
    lines,
    labels,
    selected,
    onToggle,
    flash,
    removing,
    underBar,
    label,
    query,
    onBranch,
    onRowOpen,
    openId,
  } = props
  const first = config.columns[0]

  return (
    <ul
      aria-label={label}
      className={cx(
        'divide-y divide-muted overflow-clip rounded-lg border border-border bg-surface',
        underBar && 'rounded-t-none border-t-0',
      )}
    >
      {lines.map((line) => {
        const name = config.rowName?.(line.row) ?? line.id
        const folding = removing.includes(line.id)
        const reference = config.reference?.(line.row) === true
        const body = (
          <>
            {selected && (
              <SelectBox
                label={labels.selectRow(name)}
                checked={selected.includes(line.id)}
                onChange={(checked) => onToggle(line.id, checked)}
              />
            )}
            {onBranch && (
              <BranchToggle
                line={line}
                labels={labels}
                name={name}
                onToggle={() => onBranch(line.id)}
              />
            )}
            <div className="min-w-0 flex-1">
              {config.card ? config.card(line.row) : first?.cell(line.row, query)}
              {rowNote(line, labels)}
            </div>
            {config.actions && <div className="shrink-0">{config.actions.cell(line.row)}</div>}
          </>
        )

        return (
          // biome-ignore lint/a11y/useKeyWithClickEvents: a click shortcut; the record's name link opens it by keyboard
          <li
            key={line.id}
            data-row={line.id}
            data-depth={line.depth}
            aria-current={line.id === openId ? 'true' : undefined}
            data-flash={flash && line.kept && !selected?.includes(line.id) ? 'true' : undefined}
            data-removing={folding ? 'true' : undefined}
            onClick={reference ? undefined : rowOpener(line.row, onRowOpen)}
            style={{ paddingInlineStart: `${0.75 + line.depth * 1.25}rem` }}
            className={cx(
              'p-3',
              reference ? 'bg-chrome' : onRowOpen && 'cursor-pointer',
              rowClass({
                line,
                flash,
                removing: folding,
                selected: selected?.includes(line.id) || line.id === openId,
              }),
            )}
          >
            {foldCell(<div className="flex items-start gap-3">{body}</div>, folding)}
          </li>
        )
      })}
    </ul>
  )
}
