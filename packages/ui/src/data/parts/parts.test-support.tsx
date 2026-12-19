import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { LABELS } from '../test-support/labels.test-support'
import {
  loadBulkBar,
  loadFiguresSummary,
  loadListEmpty,
  loadListFigures,
  loadListPager,
} from '../test-support/ui/planned.test-support'
import type {
  BulkBarProps,
  FiguresSummaryProps,
  ListEmptyProps,
  ListFiguresProps,
  ListPagerProps,
  ListState,
} from '../test-support/ui/planned-types.test-support'
import { baseState, memberConfig, page, withFigures } from '../test-support/ui/sample.test-support'

export async function renderPager(options: Partial<ListPagerProps> = {}) {
  const ListPager = await loadListPager()
  const onStateChange = vi.fn<(next: ListState) => void>()
  const view = render(
    <ListPager
      config={memberConfig()}
      state={baseState({ pageSize: 25 })}
      onStateChange={onStateChange}
      labels={LABELS}
      total={120}
      {...options}
    />,
  )

  return { ...view, onStateChange }
}

export async function renderFigures(options: Partial<ListFiguresProps> = {}) {
  const ListFigures = await loadListFigures()
  const onStateChange = vi.fn<(next: ListState) => void>()
  const view = render(
    <ListFigures
      config={withFigures()}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      data={page({ total: 120 })}
      {...options}
    />,
  )

  return { ...view, onStateChange }
}

export async function renderSummary(options: Partial<FiguresSummaryProps> = {}) {
  const FiguresSummary = await loadFiguresSummary()
  const onOpenChange = vi.fn<(open: boolean) => void>()
  const view = render(
    <FiguresSummary
      config={withFigures()}
      labels={LABELS}
      data={page({ total: 120 })}
      open={false}
      onOpenChange={onOpenChange}
      {...options}
    />,
  )

  return { ...view, onOpenChange }
}

export async function renderEmpty(options: Partial<ListEmptyProps> = {}) {
  const ListEmpty = await loadListEmpty()
  const onStateChange = vi.fn<(next: ListState) => void>()
  const view = render(
    <ListEmpty
      config={memberConfig()}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      {...options}
    />,
  )

  return { ...view, onStateChange }
}

export async function renderBulk(options: Partial<BulkBarProps> = {}) {
  const BulkBar = await loadBulkBar()
  const onSelectedChange = vi.fn<(ids: string[]) => void>()
  const view = render(
    <BulkBar
      config={memberConfig()}
      labels={LABELS}
      selected={['m1', 'm2']}
      onSelectedChange={onSelectedChange}
      {...options}
    />,
  )

  return { ...view, onSelectedChange }
}
