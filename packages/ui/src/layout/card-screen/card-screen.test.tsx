import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import { TitleToolsProvider } from '../title-tools/title-tools.provider'
import { CardScreen } from './card-screen'
import { CardScreenClose } from './card-screen.close'

// docs/design/components.md, "Card screen" (ticket 280, round 6): top bar, card in main, footer.
// `actions` (the bar's right), `legal` (the footer's text) and `brand` (what the bar's left shows instead of the worKampo logo, e.g. the company on the checkout return) are spread so these compile before they exist.
const parts = (extra: { actions?: ReactNode; legal?: ReactNode; brand?: ReactNode }) => extra

// The logo's name is split in two weights («wor» + <b>Kampo</b>), so Testing Library's own-text match cannot find it.
const logoIn = (container: HTMLElement) =>
  within(container).getAllByText((_, el) => el?.textContent === 'worKampo')[0] as HTMLElement

const follows = (a: Node, b: Node) =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING

it('CardScreen has the bar (banner) with the logo and its actions, the card in main and the footer (contentinfo)', () => {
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
  expect(logoIn(banner)).toBeTruthy()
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

// Ticket #729.
it('CardScreen with `dot` draws it after the title, out of its accessible name', () => {
  const { rerender } = render(
    <CardScreen title="Sign in" dot>
      form
    </CardScreen>,
  )

  const heading = screen.getByRole('heading', { level: 1, name: 'Sign in' })
  expect(heading.lastElementChild?.getAttribute('aria-hidden')).toBe('true')
  expect(heading.textContent).toBe('Sign in')

  rerender(<CardScreen title="Sign in">form</CardScreen>)
  expect(heading.childElementCount).toBe(0)
})

it('CardScreen keeps the logo out of the card, which has the title and the task only', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const card = document.querySelector('[data-slot="card"]')
  expect(card?.contains(screen.getByRole('heading', { level: 1 }))).toBe(true)
  expect(card?.textContent).toContain('form')
  expect(card?.textContent).not.toContain('worKampo')
  expect(card?.contains(screen.getByRole('banner'))).toBe(false)
})

it('CardScreen puts nothing at the right of the bar without actions, and no slot under the card', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const banner = screen.getByRole('banner')
  expect(banner.textContent).toBe('worKampo')
  expect(within(banner).queryByRole('combobox')).toBeNull()
  expect(within(banner).queryByRole('button')).toBeNull()
  // The card is the last thing in main: nothing is reserved under it.
  const card = document.querySelector('[data-slot="card"]')
  expect(screen.getByRole('main').lastElementChild?.contains(card)).toBe(true)
})

it('CardScreen centres the card between bar and footer and, when it does not fit, starts at the top (safe center)', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const main = screen.getByRole('main')

  expect(main.className).toMatch(/(^|\s)flex-1(\s|$)/)
  expect(main.className).toMatch(/justify-center-safe/)
  expect(main.className).toMatch(/items-center/)
})

it('CardScreen fills the screen on the chrome background, the footer at the bottom', () => {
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

it('CardScreen with a brand shows it at the left of the bar, in place of the worKampo logo', () => {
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
  expect(screen.queryAllByText((_, el) => el?.textContent === 'worKampo')).toHaveLength(0)
  // The company is in the bar only, never inside the card.
  expect(document.querySelector('[data-slot="card"]')?.textContent).not.toContain('Northwind')
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
})

it('CardScreen with an avatar draws it before the h1, which is centred beside it and keeps its name', () => {
  render(
    <CardScreen title="Northwind Logistics" titleAvatar={<span data-testid="avatar">NL</span>}>
      body
    </CardScreen>,
  )

  const heading = screen.getByRole('heading', { level: 1, name: 'Northwind Logistics' })
  expect(follows(screen.getByTestId('avatar'), heading)).toBeTruthy()
  expect(heading.className).toMatch(/(^|\s)self-center(\s|$)/)
})

it('CardScreen without a brand shows the worKampo logo in the bar', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  expect(logoIn(screen.getByRole('banner'))).toBeTruthy()
})

it('CardScreen logo name has «wor» in normal weight and «Kampo» in a heavier one', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const kampo = within(screen.getByRole('banner')).getByText('Kampo')
  const wor = within(screen.getByRole('banner')).getByText('wor')
  expect(kampo.className).toMatch(/(^|\s)font-semibold(\s|$)/)
  expect(wor.className).not.toMatch(/font-(semibold|bold|medium)/)
})

// Ticket #359: the title tools of a card screen (more in title-tools.test.tsx).
it('@id:companies-359-5 E5 CardScreen shows the help link after its h1, inside the card', () => {
  const label = 'Ayuda sobre esta página (se abre en otra pestaña)'

  render(
    <TitleToolsProvider
      value={{ help: { href: '/docs/companies', label, tooltip: 'Ayuda sobre esta página' } }}
    >
      <CardScreen title="Elige una empresa">form</CardScreen>
    </TitleToolsProvider>,
  )

  const card = document.querySelector('[data-slot="card"]')
  expect(card?.contains(screen.getByRole('link', { name: label }))).toBe(true)
  expect(screen.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeTruthy()
})

it('the X of the card is a link after its content, so the tab order starts with the task', () => {
  render(
    <CardScreen title="Sign in">
      <input aria-label="Email" />
      <CardScreenClose href="/" label="Close" />
    </CardScreen>,
  )

  const close = screen.getByRole('link', { name: 'Close' })
  expect(close.getAttribute('href')).toBe('/')
  expect(document.querySelector('[data-slot="card"]')?.contains(close)).toBe(true)
  expect(follows(screen.getByRole('textbox', { name: 'Email' }), close)).toBeTruthy()
})
