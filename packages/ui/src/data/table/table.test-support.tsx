import { render } from '@testing-library/react'
import { vi } from 'vitest'
import type { ListState } from '../data-list.types'
import { LABELS } from '../test-support/labels.test-support'
import {
  baseState,
  MEMBERS,
  type Member,
  memberConfig,
} from '../test-support/ui/sample.test-support'
import { DataTable, type DataTableProps } from './data-table'

type Options = Partial<DataTableProps<Member>>

export async function renderTable(options: Options = {}) {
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
