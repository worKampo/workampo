import { cx } from '../../../_shared/cx'
import { Tooltip } from '../../../overlays/overlays'
import type { ResolvedListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'
import { foldCell, rowClass, rowNote } from '../../table/_shared/table-row'
import { FOCUS, type Line, rowOpener } from '../../table/_shared/table-rows'
import { SelectBox } from '../../table/_shared/table-select'

// A level starts under its parent's content: the chevron (28 px) and its gap (10 px), after the row's own 8 px.
const INDENT = 38
const EDGE = 8

export type TreeListProps<Row> = {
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
  onBranch: (id: string) => void
  onRowOpen?: ((row: Row) => void) | undefined
}

// docs/design/patterns.md, Lists: a hierarchy drawn as a tree, at every width. One row per item with its chevron,
// what `config.tree.row` draws and its actions; no headers, no columns. A reference row (the thing everything hangs
// from) has no chevron and never folds, and what is under it starts at the first level.
export function TreeList<Row>(props: TreeListProps<Row>) {
  const { config, lines, labels, selected, onToggle, flash, removing, underBar, label, query } =
    props
  const rooted = lines.some((line) => line.depth === 0 && config.reference?.(line.row) === true)

  return (
    <ul
      aria-label={label}
      className={cx(
        'divide-y divide-muted overflow-clip rounded-lg border border-border bg-surface text-sm',
        underBar && 'rounded-t-none border-t-0',
      )}
    >
      {lines.map((line) => {
        const name = config.rowName?.(line.row) ?? line.id
        const reference = config.reference?.(line.row) === true
        const folding = removing.includes(line.id)
        const chosen = selected?.includes(line.id)
        const depth = reference ? 0 : Math.max(0, line.depth - (rooted ? 1 : 0))
        const toggle = line.open ? labels.treeClose(name) : labels.treeOpen(name)
        const chevron = () => {
          if (reference) return null
          if (line.kids === 0) return <span className="w-7 shrink-0" aria-hidden="true" />

          return (
            <Tooltip content={toggle} hideOnTouch>
              <button
                type="button"
                aria-expanded={line.open}
                aria-label={toggle}
                onClick={() => props.onBranch(line.id)}
                className={cx(
                  'mt-0.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-text-2 hover:bg-muted hover:text-text',
                  FOCUS,
                )}
              >
                <span className={cx('motion-safe:transition-transform', line.open && 'rotate-180')}>
                  {DataIcons.treeFold}
                </span>
              </button>
            </Tooltip>
          )
        }

        return (
          // biome-ignore lint/a11y/useAriaPropsSupportedByRole: ARIA 1.2 gives `listitem` aria-level
          // biome-ignore lint/a11y/useKeyWithClickEvents: a click shortcut; the record's name link opens it by keyboard
          <li
            key={line.id}
            data-depth={depth}
            // The indent is only seen: the level is what a screen reader tells, the root being the first.
            aria-level={line.depth + 1}
            data-anc={line.anc && !reference ? 'true' : undefined}
            data-flash={flash && line.kept && !chosen ? 'true' : undefined}
            data-removing={folding ? 'true' : undefined}
            onClick={reference ? undefined : rowOpener(line.row, props.onRowOpen)}
            // Capped, so a deep branch on a narrow screen keeps room for its chevron and name.
            style={{
              paddingInlineStart: `min(${EDGE + depth * INDENT}px, max(25%, 100% - 28rem))`,
            }}
            className={cx(
              'min-h-13 py-2 pe-2 max-lg:min-h-14',
              reference
                ? 'bg-chrome'
                : cx(
                    props.onRowOpen && 'cursor-pointer',
                    !chosen && line.mark === null && 'hover:bg-surface-hover',
                  ),
              line.anc && !reference && 'opacity-55 hover:opacity-80',
              rowClass({
                line: { ...line, anc: false },
                flash,
                removing: folding,
                selected: chosen,
              }),
            )}
          >
            {foldCell(
              <div className="flex items-start gap-2.5">
                {selected && (
                  <SelectBox
                    label={labels.selectRow(name)}
                    checked={chosen === true}
                    onChange={(checked) => onToggle(line.id, checked)}
                  />
                )}
                {chevron()}
                <div className="min-w-0 flex-1">
                  {config.tree?.row?.(line.row, query, { kids: line.kids })}
                  {rowNote(line, labels)}
                </div>
                <div className="shrink-0">{config.tree?.actions?.(line.row)}</div>
              </div>,
              folding,
            )}
          </li>
        )
      })}
    </ul>
  )
}
