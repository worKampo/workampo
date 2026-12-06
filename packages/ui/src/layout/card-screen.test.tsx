import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import { CardScreen } from './card-screen'

// docs/design/components.md, "Card screen" (ticket 280).
// `footer` is the slot under the card; the prop is spread so these compile before it exists.
const underCard = (footer: ReactNode) => ({ footer })

it('CardScreen puts the logo, the card and the slot in one column inside main, with no banner', () => {
  render(
    <CardScreen title="Sign in" {...underCard(<span>slot</span>)}>
      form
    </CardScreen>,
  )

  const main = screen.getByRole('main')
  const logo = screen.getByText('worKampo')
  const heading = screen.getByRole('heading', { level: 1, name: 'Sign in' })
  const slot = screen.getByText('slot')

  expect(screen.queryByRole('banner')).toBeNull()
  expect(main.contains(logo)).toBe(true)
  expect(main.contains(slot)).toBe(true)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(main.textContent).toContain('form')
  expect(logo.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(heading.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('CardScreen centres the column and, when it does not fit, starts at the top (safe center)', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const main = screen.getByRole('main')
  const page = [main, main.parentElement]

  expect(page.some((node) => /justify-center-safe/.test(node?.className ?? ''))).toBe(true)
  expect(page.some((node) => /items-center/.test(node?.className ?? ''))).toBe(true)
})

it('CardScreen footer renders under the card, after its task, not inside the card', () => {
  render(
    <CardScreen title="Sign in" {...underCard(<select aria-label="Language" />)}>
      form
    </CardScreen>,
  )

  const select = screen.getByRole('combobox', { name: 'Language' })
  const form = screen.getByText('form')

  expect(form.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  // The Card carries `data-slot="card"` (T3): the slot is outside it, the task inside.
  const card = document.querySelector('[data-slot="card"]')
  expect(card?.contains(form)).toBe(true)
  expect(card?.contains(select)).toBe(false)
})

it('CardScreen keeps the height of its slot when it is empty, so the block does not move', () => {
  const { unmount } = render(<CardScreen title="Sign in">form</CardScreen>)
  const empty = screen.getByRole('main').lastElementChild
  expect(empty?.className).toMatch(/(^|\s)(min-)?h-11(\s|$)/)
  expect(empty?.textContent).toBe('')
  unmount()

  render(
    <CardScreen title="Sign in" {...underCard(<span>slot</span>)}>
      form
    </CardScreen>,
  )

  expect(screen.getByText('slot').parentElement?.className).toMatch(/(^|\s)(min-)?h-11(\s|$)/)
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

it('CardScreen spaces the logo 28 px from the card, the card 16 px from the slot, and pads the card 20 px', () => {
  render(<CardScreen title="Sign in">form</CardScreen>)

  const main = screen.getByRole('main')
  const card = document.querySelector('[data-slot="card"]')
  expect(main.className).not.toMatch(/(^|\s)gap-/)
  expect(card?.className).toMatch(/(^|\s)mt-7(\s|$)/)
  expect(card?.className).toMatch(/(^|\s)p-5(\s|$)/)
  expect(main.lastElementChild?.className).toMatch(/(^|\s)mt-4(\s|$)/)
  expect(screen.getByText('worKampo').className).toMatch(/(^|\s)gap-3(\s|$)/)
})
