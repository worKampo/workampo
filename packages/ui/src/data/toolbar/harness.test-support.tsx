import { render } from '@testing-library/react'
import { useState } from 'react'
import { vi } from 'vitest'
import { LABELS } from '../test-support/labels.test-support'
import { loadDataList, loadListUrl } from '../test-support/ui/planned.test-support'
import type { DataListProps, ListState } from '../test-support/ui/planned-types.test-support'
import { baseState, memberConfig, page } from '../test-support/ui/sample.test-support'

type Options = Partial<Omit<DataListProps, 'onStateChange'>> & { state?: ListState }

// The page that owns the state, as a route does: `DataList` returns the next state, the page keeps it.
export async function renderList(options: Options = {}) {
  const DataList = await loadDataList()
  const onStateChange = vi.fn<(next: ListState) => void>()
  const props = {
    config: memberConfig(),
    data: page(),
    labels: LABELS,
    ...options,
  }

  function Page() {
    const [state, setState] = useState(options.state ?? baseState())

    return (
      <DataList
        {...props}
        state={state}
        onStateChange={(next) => {
          onStateChange(next)
          setState(next)
        }}
      />
    )
  }
  const view = render(<Page />)

  return { ...view, onStateChange }
}

// The page of a route: its search params are the state (`listStateFromSearch`), and a change writes them back
// (`listStateToSearch`), with `replace`, so the history gains no entry.
export async function renderRoute(
  search: Record<string, unknown>,
  { config = memberConfig(), ...extra }: Partial<DataListProps> = {},
) {
  const DataList = await loadDataList()
  const { listStateFromSearch, listStateToSearch } = await loadListUrl()
  const writes: Record<string, string>[] = []

  function Route() {
    const [params, setParams] = useState(search)

    return (
      <DataList
        config={config}
        data={page({ total: 120 })}
        labels={LABELS}
        state={listStateFromSearch(config, params)}
        onStateChange={(next) => {
          const written = listStateToSearch(config, next)
          writes.push(written)
          setParams(written)
        }}
        {...extra}
      />
    )
  }
  const view = render(<Route />)

  return { ...view, writes }
}
