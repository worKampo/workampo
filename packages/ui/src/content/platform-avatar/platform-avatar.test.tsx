import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PlatformAvatar } from './platform-avatar'

it('#462 is the mark of worKampo, hidden from the screen reader', () => {
  const { container } = render(<PlatformAvatar />)

  expect(container.textContent).toBe('wK')
  expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
})
