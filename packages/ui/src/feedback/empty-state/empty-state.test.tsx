import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { EmptyState } from './empty-state'

afterEach(cleanup)

it('shows the icon in a soft circle, the title, the paragraph and the action in a dashed card', () => {
  render(
    <EmptyState
      icon={<svg data-testid="icon" />}
      title="Nada aún"
      action={<button type="button">Crear</button>}
    >
      Crea la primera.
    </EmptyState>,
  )

  expect(screen.getByRole('heading', { level: 2, name: 'Nada aún' })).toBeTruthy()
  expect(screen.getByText('Crea la primera.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Crear' })).toBeTruthy()
  const card = document.querySelector('[data-slot="empty-state"]')
  expect(card?.className).toContain('border-dashed')
  expect(screen.getByTestId('icon').parentElement?.className).toContain('bg-muted')
})

it('fills the content area only when it is the whole page', () => {
  const { rerender } = render(
    <EmptyState icon={null} title="T">
      t
    </EmptyState>,
  )
  expect(
    document.querySelector('[data-slot="empty-state"]')?.parentElement?.className ?? '',
  ).not.toContain('grow')

  rerender(
    <EmptyState icon={null} title="T" fills>
      t
    </EmptyState>,
  )
  expect(document.querySelector('[data-slot="empty-state"]')?.parentElement?.className).toContain(
    'grow',
  )
})
