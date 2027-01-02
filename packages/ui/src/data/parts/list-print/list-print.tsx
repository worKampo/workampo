import { createPortal } from 'react-dom'
import { cx } from '../../../_shared/cx'
import type { ResolvedListConfig } from '../../config/_shared/list-config'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { visibleColumns } from '../../table/_shared/table-rows'
import { countOf } from '../list-pager/list-pager'

type ListPrintProps<Row> = {
  config: ResolvedListConfig<Row>
  state: ListState
  labels: DataListLabels
  rows: Row[]
  at: Date
}

// docs/design/components.md, "Bulk bar": the sheet of «Imprimir las marcadas», only on paper, where it takes the place
// of the whole page (`data-print-sheet`, styles.css). Always a table, also from a phone: the title, how many rows and
// when, then the rows with the columns the person sees.
export function ListPrint<Row>({ config, state, labels, rows, at }: ListPrintProps<Row>) {
  const columns = visibleColumns(config, state)
  const cell = (numeric: boolean) => cx('px-2 py-1.5 text-start align-top', numeric && 'text-end')

  return createPortal(
    <section data-print-sheet="" className="hidden print:block">
      <h1 className="text-xl font-semibold">{config.select?.print?.title}</h1>
      <p className="mb-4 mt-1 text-xs">
        {countOf(config, rows.length)} · {labels.printedAt(at)}
      </p>
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-border-hard">
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={cx(cell(column.sort === 'number'), 'font-semibold')}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={config.rowId(row)} className="break-inside-avoid border-b border-border">
              {columns.map((column) => (
                <td key={column.id} className={cell(column.sort === 'number')}>
                  {column.cell(row, '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>,
    document.body,
  )
}
