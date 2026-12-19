import { render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { vi } from 'vitest'
import type { ListState } from '../data-list.types'
import { LABELS } from '../test-support/labels.test-support'
import {
  baseState,
  COUNTS,
  type Member,
  memberConfig,
} from '../test-support/ui/sample.test-support'
import { FilterButton } from './filter-button'
import { FilterPanel } from './filter-panel'

type FilterPanelProps = ComponentProps<typeof FilterPanel<Member>>
type FilterButtonProps = ComponentProps<typeof FilterButton<Member>>

export async function renderPanel(
  options: Partial<FilterPanelProps> & { manyGroups?: boolean } = {},
) {
  const { manyGroups, ...rest } = options
  const onApply = vi.fn<(f: Record<string, string[]>) => void>()
  const view = render(
    <FilterPanel
      config={memberConfig({ manyGroups })}
      labels={LABELS}
      f={{}}
      counts={COUNTS}
      onApply={onApply}
      {...rest}
    />,
  )

  return { ...view, onApply }
}

export async function renderButton(
  options: Partial<FilterButtonProps> & { manyGroups?: boolean } = {},
) {
  const { manyGroups, ...rest } = options
  const onStateChange = vi.fn<(next: ListState) => void>()
  const view = render(
    <FilterButton
      config={memberConfig({ manyGroups })}
      state={baseState()}
      onStateChange={onStateChange}
      labels={LABELS}
      counts={COUNTS}
      {...rest}
    />,
  )

  return { ...view, onStateChange }
}
