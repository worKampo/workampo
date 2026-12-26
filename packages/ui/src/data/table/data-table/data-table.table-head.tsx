import { cx } from '../../../_shared/cx'
import type { ListColumn } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { nextSort } from '../../state/list-state/list-state'
import { FOCUS } from '../_shared/table-rows'
import { SelectBox } from '../_shared/table-select'

type TableHeadProps<Row> = {
  columns: ListColumn<Row>[]
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  // False in the tree, which never sorts.
  sortable: boolean
  select?:
    | { checked: boolean | 'indeterminate'; tip: string; onChange: (checked: boolean) => void }
    | undefined
  // The bulk bar sits on top of the table: the head sticks under it, square, and the bar's line is its top.
  underBar?: boolean | undefined
  // The name of the actions column, when the list has one.
  actions?: string | undefined
}

const cell =
  'sticky z-3 h-10 whitespace-nowrap border-b border-border bg-table-head px-3 text-xs font-medium text-text-2'
// Stuck 8 px below the top, the head reads as the frame's top (its own line and corners) with a band of the page's
// colour above it; at rest the frame clips that band. Under the bulk bar (8 + 50 px) it is square and has no band.
const ALONE =
  'top-2 border-t shadow-(--shadow-table-band) first:rounded-ss-lg first:shadow-(--shadow-table-band-start) last:rounded-se-lg last:shadow-(--shadow-table-band-end)'
const UNDER_BAR = 'top-14.5'

export function TableHead<Row>({
  columns,
  state,
  onStateChange,
  labels,
  sortable,
  select,
  underBar = false,
  actions,
}: TableHeadProps<Row>) {
  const th = cx(cell, underBar ? UNDER_BAR : ALONE)
  const align = (column: ListColumn<Row>) => (column.sort === 'number' ? 'text-end' : 'text-start')
  const current = state.sort.replace(/^-/, '')
  const descending = state.sort.startsWith('-')

  return (
    <thead>
      <tr>
        {select && (
          <th scope="col" className={cx(th, 'w-10 text-start')}>
            <SelectBox
              label={labels.selectAll}
              checked={select.checked}
              onChange={select.onChange}
              tip={select.tip}
            />
          </th>
        )}
        {columns.map((column) => {
          const sorts = sortable && column.sort !== undefined
          const sorted = sorts && current === column.id
          const direction = descending ? 'descending' : 'ascending'
          const aria = sorted ? direction : 'none'

          return (
            <th
              key={column.id}
              scope="col"
              aria-sort={sorts ? aria : undefined}
              className={cx(th, align(column), sorts && 'px-2')}
              style={{ width: column.width }}
            >
              {sorts ? (
                <button
                  type="button"
                  onClick={() => onStateChange(nextSort(state, column.id))}
                  className={cx(
                    'group inline-flex h-7 items-center gap-1 rounded px-1 hover:bg-surface-hover hover:text-text',
                    FOCUS,
                    sorted && 'text-text',
                  )}
                >
                  {column.label}
                  <span
                    className={cx(
                      'motion-safe:transition-opacity',
                      sorted
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-45 group-focus-visible:opacity-45',
                      sorted && descending && 'rotate-180',
                    )}
                  >
                    {DataIcons.chevronUp}
                  </span>
                </button>
              ) : (
                column.label
              )}
            </th>
          )
        })}
        {actions !== undefined && (
          <th scope="col" className={cx(th, 'w-14')}>
            <span className="sr-only">{actions}</span>
          </th>
        )}
      </tr>
    </thead>
  )
}
