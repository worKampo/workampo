import type { ListPage } from '@workampo/protocol/list-query'
import { type RefObject, useState } from 'react'
import { flushSync } from 'react-dom'
import type { ResolvedListConfig } from '../../config/_shared/list-config'
import type { ListState } from '../../data-list/data-list.types'
import { matchingRows } from '../../table/_shared/table-rows'

type Options<Row> = {
  config: ResolvedListConfig<Row>
  state: ListState
  data: ListPage<Row> | undefined
  // What holds the rows, to move the focus to the first one that appears.
  area: RefObject<HTMLElement | null>
}

// A short list (`limit`), as a record's: it is given every row, searches and filters them here, and shows the first
// ones until «Ver N más», whose button goes away once pressed. Any other list shows what the server returned.
export function useShortList<Row>({ config, state, data, area }: Options<Row>) {
  const [all, setAll] = useState(false)
  const { limit } = config
  if (limit === undefined || !data) return { data, hidden: 0, seeMore: () => {} }

  const matches = matchingRows({ config, state, rows: data.items })
  const items = all ? matches : matches.slice(0, limit)

  return {
    data: { ...data, items, total: matches.length },
    hidden: matches.length - items.length,
    seeMore: () => {
      flushSync(() => setAll(true))
      const row = area.current?.querySelectorAll<HTMLElement>('[data-row]')[limit]
      if (!row) return
      row.tabIndex = -1
      row.focus()
    },
  }
}
