import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { UsageBar } from './usage-bar'

it.each([
  { used: 2, max: 8, width: '25%' },
  { used: 12, max: 10, width: '100%' },
  { used: 0, max: 0, width: '100%' },
])('$used of $max fills $width, never more than the bar', ({ used, max, width }) => {
  const { container } = render(<UsageBar used={used} max={max} level="ok" />)

  const bar = container.firstElementChild
  expect((bar?.firstElementChild as HTMLElement | null)?.style.width).toBe(width)
  // The text beside it says the same.
  expect(bar?.getAttribute('aria-hidden')).toBe('true')
})
