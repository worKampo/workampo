import { type ListConfig, listStateFromSearch } from '@workampo/ui/data'
import type { HistoryRequest } from '#app/use-cases/companies/_api/history.api'
import { historyList } from '#domain/companies/history/_shared/history-list'

const ADDRESS: ListConfig<never> = {
  spec: historyList,
  noun: { one: '', many: '', none: '' },
  rowId: () => '',
  columns: [],
}

// What the address asks of the API: the order and how many each time. The rest of it (the columns) is the table's.
export function requestFromSearch(search: Record<string, unknown>): HistoryRequest {
  const { sort, pageSize } = listStateFromSearch(ADDRESS, search)

  return { sort, pageSize }
}
