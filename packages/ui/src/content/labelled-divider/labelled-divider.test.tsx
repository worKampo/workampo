import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { LabelledDivider } from './labelled-divider'

it('LabelledDivider shows its label between two decorative lines, read once', () => {
  const { container } = render(<LabelledDivider>or</LabelledDivider>)

  const lines = container.querySelectorAll('span')
  expect(lines).toHaveLength(2)
  for (const line of lines) expect(line.getAttribute('aria-hidden')).toBe('true')
  expect(screen.getAllByText('or')).toHaveLength(1)
  expect(container.firstElementChild?.textContent).toBe('or')
  // docs/design/components.md: 13 px in --text-2, the app's body size.
  expect(container.firstElementChild?.classList.contains('text-body')).toBe(true)
  expect(container.firstElementChild?.classList.contains('text-text-2')).toBe(true)
})
