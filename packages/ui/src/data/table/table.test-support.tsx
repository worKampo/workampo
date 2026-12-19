import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { LABELS } from '../test-support/labels.test-support'
import { loadDataTable } from '../test-support/ui/planned.test-support'
import type { DataTableProps, ListState } from '../test-support/ui/planned-types.test-support'
import { baseState, MEMBERS, memberConfig } from '../test-support/ui/sample.test-support'

type Options = Partial<DataTableProps>

export async function renderTable(options: Options = {}) {
  const DataTable = await loadDataTable()
  const onStateChange = vi.fn<(next: ListState) => void>()
  const onSelectedChange = vi.fn<(ids: string[]) => void>()
  const table = (over: Options) => (
    <DataTable
      config={memberConfig()}
      rows={MEMBERS}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      selected={[]}
      onSelectedChange={onSelectedChange}
      {...options}
      {...over}
    />
  )
  const view = render(table({}))

  // The same table with other props, as the page re-renders it.
  const update = (over: Options) => view.rerender(table(over))

  return { ...view, update, onStateChange, onSelectedChange }
}
