import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { LABELS } from '../test-support/labels.test-support'
import { loadFilterButton, loadFilterPanel } from '../test-support/ui/planned.test-support'
import type {
  FilterButtonProps,
  FilterPanelProps,
  ListState,
} from '../test-support/ui/planned-types.test-support'
import { baseState, COUNTS, memberConfig } from '../test-support/ui/sample.test-support'

export async function renderPanel(
  options: Partial<FilterPanelProps> & { manyGroups?: boolean } = {},
) {
  const FilterPanel = await loadFilterPanel()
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
  const FilterButton = await loadFilterButton()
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
