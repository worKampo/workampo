import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { LogoMark } from './logo-mark'

it('@id:companies-92-11 LogoMark is the decorative colour logo of the size asked, unique in the page', () => {
  const { container } = render(
    <>
      <LogoMark size={96} />
      <LogoMark size={40} />
    </>,
  )

  const [large, small] = container.querySelectorAll('svg')
  const ids = [...container.querySelectorAll('[id]')].map((element) => element.id)
  expect(large?.getAttribute('aria-hidden')).toBe('true')
  expect(large?.getAttribute('width')).toBe('96')
  expect(small?.getAttribute('width')).toBe('40')
  expect(large?.querySelector('[fill="#F2760A"]')).not.toBeNull()
  expect(container.textContent).toBe('')
  expect(new Set(ids).size).toBe(ids.length)
})

it('tight, it leaves out the air around the circle', () => {
  const { container } = render(<LogoMark size={28} tight />)

  expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe('160 160 704 704')
})
