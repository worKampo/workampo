import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { LABELS } from '../test-support/labels.test-support'
import {
  loadListSearch,
  loadListToolbar,
  loadTableMenu,
} from '../test-support/ui/planned.test-support'
import type {
  ListSearchProps,
  ListState,
  ListToolbarProps,
  TableMenuProps,
} from '../test-support/ui/planned-types.test-support'
import { baseState, COUNTS, memberConfig } from '../test-support/ui/sample.test-support'

export async function renderSearch(options: Partial<ListSearchProps> = {}) {
  const ListSearch = await loadListSearch()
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

export async function renderMenu(options: Partial<TableMenuProps> = {}) {
  const TableMenu = await loadTableMenu()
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

export async function renderToolbar(options: Partial<ListToolbarProps> = {}) {
  const ListToolbar = await loadListToolbar()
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
