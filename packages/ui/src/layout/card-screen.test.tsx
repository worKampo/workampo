import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import { CardScreen } from './card-screen'

// docs/design/components.md, "Card screen" (ticket 280, round 6): top bar, card in main, footer.
// `actions` (the bar's right), `legal` (the footer's text) and `brand` (what the bar's left shows instead of the worKampo logo, e.g. the company on the checkout return) are spread so these compile before they exist.
const parts = (extra: { actions?: ReactNode; legal?: ReactNode; brand?: ReactNode }) => extra

const follows = (a: Node, b: Node) =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING

it.fails('CardScreen has the bar (banner) with the logo and its actions, the card in main and the footer (contentinfo)', () => {
  render(
    <CardScreen
      title="Sign in"
      {...parts({ actions: <select aria-label="Language" />, legal: <span>legal text</span> })}
    >
      form
    </CardScreen>,
  )

  const banner = screen.getByRole('banner')
  const main = screen.getByRole('main')
  const footer = screen.getByRole('contentinfo')
  const heading = screen.getByRole('heading', { level: 1, name: 'Sign in' })
  expect(within(banner).getByText('worKampo')).toBeTruthy()
  expect(within(banner).getByRole('combobox', { name: 'Language' })).toBeTruthy()
  expect(main.contains(heading)).toBe(true)
  expect(main.textContent).toContain('form')
  expect(banner.contains(main)).toBe(false)
  expect(main.contains(banner)).toBe(false)
  expect(main.contains(footer)).toBe(false)
  expect(within(footer).getByText('legal text')).toBeTruthy()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  // The tab order is the bar, the card, the footer.
  expect(follows(banner, main)).toBeTruthy()
  expect(follows(main, footer)).toBeTruthy()
})

it.fails('CardScreen keeps the logo out of the card, which has the title and the task only', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const card = document.querySelector('[data-slot="card"]')
  expect(card?.contains(screen.getByRole('heading', { level: 1 }))).toBe(true)
  expect(card?.textContent).toContain('form')
  expect(card?.textContent).not.toContain('worKampo')
  expect(card?.contains(screen.getByRole('banner'))).toBe(false)
})

it.fails('CardScreen puts nothing at the right of the bar without actions, and no slot under the card', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const banner = screen.getByRole('banner')
  expect(banner.textContent).toBe('worKampo')
  expect(within(banner).queryByRole('combobox')).toBeNull()
  expect(within(banner).queryByRole('button')).toBeNull()
  // The card is the last thing in main: nothing is reserved under it.
  const card = document.querySelector('[data-slot="card"]')
  expect(screen.getByRole('main').lastElementChild?.contains(card)).toBe(true)
})

it.fails('CardScreen centres the card between bar and footer and, when it does not fit, starts at the top (safe center)', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const main = screen.getByRole('main')

  expect(main.className).toMatch(/(^|\s)flex-1(\s|$)/)
  expect(main.className).toMatch(/justify-center-safe/)
  expect(main.className).toMatch(/items-center/)
})

it.fails('CardScreen fills the screen on the chrome background, the footer at the bottom', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const page = screen.getByRole('main').parentElement
  expect(page?.className).toMatch(/min-h-screen/)
  expect(page?.className).toMatch(/bg-chrome/)
  expect(page?.className).toMatch(/flex-col/)
  expect(page?.contains(screen.getByRole('banner'))).toBe(true)
  expect(page?.contains(screen.getByRole('contentinfo'))).toBe(true)
})

it('CardScreen keeps the 20 px card padding', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  expect(document.querySelector('[data-slot="card"]')?.className).toMatch(/(^|\s)p-5(\s|$)/)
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

it.fails('CardScreen with a brand shows it at the left of the bar, in place of the worKampo logo', () => {
  render(
    <CardScreen
      title="Pago recibido"
      {...parts({ brand: <span data-testid="company-avatar">Northwind Logistics</span> })}
    >
      body
    </CardScreen>,
  )

  const banner = screen.getByRole('banner')
  expect(within(banner).getByText('Northwind Logistics')).toBeTruthy()
  expect(within(banner).getByTestId('company-avatar')).toBeTruthy()
  expect(screen.queryByText('worKampo')).toBeNull()
  // The company is in the bar only, never inside the card.
  expect(document.querySelector('[data-slot="card"]')?.textContent).not.toContain('Northwind')
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
})

it('CardScreen without a brand shows the worKampo logo in the bar', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  expect(screen.getByText('worKampo')).toBeTruthy()
})
