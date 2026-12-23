import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PersonSummary } from './person-card.summary'

it('says who they are, and copies the email', () => {
  const onCopy = vi.fn()
  const { container } = render(
    <PersonSummary
      name="Nora Puig"
      roles="Administrador · Sede Norte"
      status={<span>Activo</span>}
      lastSeen="Última vez hace 2 h"
      email={{ address: 'nora@example.com', copyLabel: 'Copiar email', onCopy }}
      footer={<a href="/team">Ver en Equipo</a>}
    />,
  )

  for (const text of ['Nora Puig', 'Administrador · Sede Norte', 'Activo', 'nora@example.com'])
    expect(screen.getByText(text)).toBeDefined()
  expect(container.textContent).toContain('Última vez hace 2 h')
  expect(screen.getByRole('link', { name: 'Ver en Equipo' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Copiar email' }))
  expect(onCopy).toHaveBeenCalledOnce()
})

it('without an email, for who may not see it, there is neither the row nor its button', () => {
  const { container } = render(<PersonSummary name="Nora Puig" status={<span>Quitado</span>} />)

  expect(container.textContent).toBe('NPNora PuigQuitado')
  expect(screen.queryByRole('button')).toBeNull()
})
