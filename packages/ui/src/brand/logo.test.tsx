import { render, screen } from '@testing-library/react'
import { APP_NAME } from '@workampo/i18n'
import { expect, it } from 'vitest'
import { Logo } from './logo'

it('Logo shows the mark and the name, which carries its meaning', () => {
  const { container } = render(
    <>
      <Logo />
      <Logo />
    </>,
  )

  const marks = container.querySelectorAll('svg')
  const maskIds = [...container.querySelectorAll('mask')].map((mask) => mask.id)

  expect(
    screen.getAllByText((_, el) => el?.textContent === APP_NAME && !el.querySelector('svg')),
  ).toHaveLength(2)
  expect(container.firstElementChild?.className.split(/\s+/)).toContain('text-text-1')
  for (const mark of marks) expect(mark.getAttribute('aria-hidden')).toBe('true')
  expect(new Set(maskIds).size).toBe(2)
})
