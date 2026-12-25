import { render } from '@testing-library/react'
import { vi } from 'vitest'
import type { ListState } from '../../data-list/data-list.types'
import { LABELS } from '../../test-support/_shared/labels.test-support'
import {
  baseState,
  type Member,
  memberConfig,
  page,
  withFigures,
} from '../../test-support/ui/_shared/sample.test-support'
import { BulkBar, type BulkBarProps } from '../bulk-bar/bulk-bar'
import { ListEmpty, type ListEmptyProps } from '../list-empty/list-empty'
import { ListFigures, type ListFiguresProps } from '../list-figures/list-figures'
import { ListMore, type ListMoreProps } from '../list-more/list-more'
import { ListPager, type ListPagerProps } from '../list-pager/list-pager'
import { FiguresSummary, type FiguresSummaryProps } from './figures-summary'

export async function renderPager(options: Partial<ListPagerProps<Member>> = {}) {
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

// A list by cursor («Cargar más»), with 50 rows loaded and more to come.
export async function renderMore(options: Partial<ListMoreProps<Member>> = {}) {
  const onStateChange = vi.fn<(next: ListState) => void>()
  const onLoad = vi.fn<() => void>()
  const bar = (over: Partial<ListMoreProps<Member>> = {}) => (
    <ListMore
      config={{ ...memberConfig(), pager: { more: true, tail: 'últimos 30 días' } }}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      loaded={50}
      loadMore={{ hasMore: true, loading: false, onLoad }}
      {...options}
      {...over}
    />
  )
  const view = render(bar())

  return {
    ...view,
    onStateChange,
    onLoad,
    update: (over: typeof options) => view.rerender(bar(over)),
  }
}

export async function renderFigures(options: Partial<ListFiguresProps<Member>> = {}) {
  const onStateChange = vi.fn<(next: ListState) => void>()
  const view = render(
    <ListFigures
      config={withFigures({ viewsOn: false })}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      data={page({ total: 120 })}
      {...options}
    />,
  )

  return { ...view, onStateChange }
}

export async function renderSummary(options: Partial<FiguresSummaryProps<Member>> = {}) {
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

export async function renderEmpty(options: Partial<ListEmptyProps<Member>> = {}) {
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

export async function renderBulk(options: Partial<BulkBarProps<Member>> = {}) {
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
