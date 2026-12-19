import { cx } from '../../_shared/cx'
import type { ListColumn } from '../config/list-config'
import { DataIcons } from '../data-icons'
import type { DataListLabels, ListState } from '../data-list.types'
import { nextSort } from '../state/list-state'
import { SelectBox } from './table-select'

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
}

const th =
  'h-10 whitespace-nowrap border-b border-border bg-table-head px-3 text-left text-xs font-medium text-text-2'

export function TableHead<Row>({
  columns,
  state,
  onStateChange,
  labels,
  sortable,
  select,
}: TableHeadProps<Row>) {
  const current = state.sort.replace(/^-/, '')
  const descending = state.sort.startsWith('-')

  return (
    <thead>
      <tr>
        {select && (
          <th scope="col" className={cx(th, 'w-10')}>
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
              className={cx(th, sorts && 'px-2')}
              style={{ width: column.width }}
            >
              {sorts ? (
                <button
                  type="button"
                  onClick={() => onStateChange(nextSort(state, column.id))}
                  className={cx(
                    'group inline-flex h-7 items-center gap-1 rounded px-1 hover:bg-surface-hover hover:text-text',
                    sorted && 'text-text',
                  )}
                >
                  {column.label}
                  <span
                    className={cx(
                      'transition-opacity',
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
      </tr>
    </thead>
  )
}
