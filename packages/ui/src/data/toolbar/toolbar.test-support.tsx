import { render } from '@testing-library/react'
import { vi } from 'vitest'
import type { ListState } from '../data-list.types'
import { LABELS } from '../test-support/labels.test-support'
import {
  baseState,
  COUNTS,
  type Member,
  memberConfig,
} from '../test-support/ui/sample.test-support'
import { ListSearch, type ListSearchProps } from './list-search'
import { ListToolbar, type ListToolbarProps } from './list-toolbar'
import { TableMenu, type TableMenuProps } from './table-menu'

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
