import { render } from '@testing-library/react'
import { useState } from 'react'
import { vi } from 'vitest'
import { DataList } from '../../data-list/data-list'
import type { DataListProps, ListState } from '../../data-list/data-list.types'
import { listStateFromSearch, listStateToSearch } from '../../state/list-url/list-url'
import { LABELS } from '../../test-support/_shared/labels.test-support'
import {
  baseState,
  COUNTS,
  type Member,
  memberConfig,
  page,
} from '../../test-support/ui/_shared/sample.test-support'
import { ListSearch, type ListSearchProps } from '../list-search/list-search'
import { ListToolbar, type ListToolbarProps } from '../list-toolbar/list-toolbar'
import { TableMenu, type TableMenuProps } from '../table-menu/table-menu'

// Renders of the toolbar parts (search, menu, toolbar) and of the whole list in a page that owns its state.

export async function renderSearch(options: Partial<ListSearchProps<Member>> = {}) {
  const onStateChange = vi.fn<(next: ListState) => void>()
  const view = render(
    <ListSearch
      config={memberConfig()}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      {...options}
    />,
  )

  return { ...view, onStateChange }
}

export async function renderMenu(options: Partial<TableMenuProps<Member>> = {}) {
  const onStateChange = vi.fn<(next: ListState) => void>()
  const view = render(
    <TableMenu
      config={memberConfig()}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      {...options}
    />,
  )

  return { ...view, onStateChange }
}

export async function renderToolbar(options: Partial<ListToolbarProps<Member>> = {}) {
  const onStateChange = vi.fn<(next: ListState) => void>()
  const onModeChange = vi.fn<(id: string) => void>()
  const view = render(
    <ListToolbar
      config={memberConfig()}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      counts={COUNTS}
      onModeChange={onModeChange}
      {...options}
    />,
  )

  return { ...view, onStateChange, onModeChange }
}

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
