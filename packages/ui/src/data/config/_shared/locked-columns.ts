import type { ListColumn } from './list-config'

// The ids that never hide: the first column and the ones the config locks.
export function lockedColumnIds<Row>(columns: readonly ListColumn<Row>[]): Set<string> {
  const ids = new Set<string>()
  columns.forEach((column, index) => {
    if (index === 0 || column.locked) ids.add(column.id)
  })
  return ids
}
