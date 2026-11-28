import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CardScreen } from './card-screen'

it('CardScreen puts the logo in a page header and the task in a card under the main landmark', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const main = screen.getByRole('main')

  expect(screen.getByRole('banner').textContent).toContain('worKampo')
  expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
  expect(main.textContent).toContain('form')
})

it('CardScreen focusTitle focuses the h1 without a focus ring, since it is not interactive', () => {
  render(
    <CardScreen title="Error" focusTitle>
      body
    </CardScreen>,
  )

  const heading = screen.getByRole('heading', { level: 1 })
  expect(document.activeElement).toBe(heading)
  expect(heading.className).toMatch(/outline-none/)
})

it('CardScreen without focusTitle keeps the default outline of the h1', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  expect(screen.getByRole('heading', { level: 1 }).className).not.toMatch(/outline-none/)
})

it.fails('CardScreen header puts its content in the page header after the logo, not in the card', () => {
  render(
    <CardScreen
      title="Sign in"
      // @ts-expect-error not implemented yet (#94)
      header={<select aria-label="Language" />}
    >
      form
    </CardScreen>,
  )

  const banner = screen.getByRole('banner')
  const select = screen.getByRole('combobox', { name: 'Language' })
  const logo = screen.getByText('worKampo')

  expect(banner.contains(select)).toBe(true)
  expect(screen.getByRole('main').contains(select)).toBe(false)
  expect(logo.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  // At 200 % zoom the header has no room for both on one line.
  expect(banner.className).toMatch(/flex-wrap/)
})
