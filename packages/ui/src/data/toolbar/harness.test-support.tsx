import { render } from '@testing-library/react'
import { useState } from 'react'
import { vi } from 'vitest'
import { DataList } from '../data-list'
import type { DataListProps, ListState } from '../data-list.types'
import { listStateFromSearch, listStateToSearch } from '../state/list-url'
import { LABELS } from '../test-support/labels.test-support'
import { baseState, type Member, memberConfig, page } from '../test-support/ui/sample.test-support'

type Options = Partial<Omit<DataListProps<Member>, 'onStateChange'>> & { state?: ListState }

// The page that owns the state, as a route does: `DataList` returns the next state, the page keeps it.
export async function renderList(options: Options = {}) {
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
  { config = memberConfig(), ...extra }: Partial<DataListProps<Member>> = {},
) {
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
