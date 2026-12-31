import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Page } from '../page/page'
import { BarScreen } from './bar-screen'

it('BarScreen has the bar with its actions, the page in main and the footer, with no menu', () => {
  render(
    <BarScreen actions={<button type="button">Ana</button>} legal="legal text">
      <Page title="My account">content</Page>
    </BarScreen>,
  )

  const main = screen.getByRole('main')
  expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Ana' })).toBeTruthy()
  expect(within(main).getByRole('heading', { level: 1, name: 'My account' })).toBeTruthy()
  expect(main.textContent).toContain('content')
  expect(screen.getByRole('contentinfo').textContent).toBe('legal text')
  expect(screen.queryByRole('navigation')).toBeNull()
})
