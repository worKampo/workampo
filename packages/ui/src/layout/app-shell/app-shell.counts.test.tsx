import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PlaceContext } from './app-shell.place-context'
import { NavSection } from './sections/_shared/nav-section'

// Ticket #829: what waits inside a section of the menu.

const waiting = (value: number) => ({ value, label: `${value} ask for more` })

const section = ({ value, rail = false }: { value: number; rail?: boolean }) => (
  <PlaceContext value={{ rail, menu: false }}>
    <NavSection
      id="clients"
      icon={<svg />}
      label="Clients"
      options={[
        { href: '/companies', label: 'Companies', count: waiting(value) },
        { href: '/users', label: 'Users' },
      ]}
      count={waiting(value)}
      open={false}
    />
  </PlaceContext>
)

it('a closed section says what waits inside, and open only its page does', () => {
  const { rerender } = render(section({ value: 2 }))

  const button = screen.getByRole('button', { name: 'Clients, 2 ask for more' })
  expect(screen.getByText('2')).toBeTruthy()
  fireEvent.click(button)
  rerender(
    <NavSection
      id="clients"
      icon={<svg />}
      label="Clients"
      options={[{ href: '/companies', label: 'Companies', count: waiting(2) }]}
      count={waiting(2)}
      open
    />,
  )

  expect(screen.getByRole('button', { name: 'Clients' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Companies, 2 ask for more' })).toBeTruthy()
})

it('on the rail it is a dot, with the same words', () => {
  render(section({ value: 2, rail: true }))

  expect(screen.getByRole('link', { name: 'Clients, 2 ask for more' })).toBeTruthy()
  expect(screen.queryByText('2')).toBeNull()
})

it('more than 99 is «99+» to the eye, and the whole number in words', () => {
  render(section({ value: 120 }))

  expect(screen.getByText('99+')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Clients, 120 ask for more' })).toBeTruthy()
})
