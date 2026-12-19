import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ErrorBlock } from './error-block'

afterEach(cleanup)

describe('ErrorBlock', () => {
  it('E1 has an icon in a tinted circle, the title, the text, the code and the action, with no card around', () => {
    render(
      <ErrorBlock
        status="warning"
        title="No tienes acceso a esto"
        body="Pídeselo a un administrador."
        code="Error 403"
        actions={<a href="/">Ir al inicio</a>}
      />,
    )

    const title = screen.getByRole('heading', { level: 1, name: 'No tienes acceso a esto' })
    const icon = title.parentElement?.querySelector('svg')
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
    expect(icon?.parentElement?.className).toContain('bg-warn-bg')
    expect(screen.getByText('Pídeselo a un administrador.')).toBeTruthy()
    expect(screen.getByText('Error 403')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir al inicio' })).toBeTruthy()
    expect(document.querySelector('[data-slot="card"]')).toBeNull()
  })

  it('E2 as a page it is a card with the action at full width', () => {
    render(
      <ErrorBlock
        status="warning"
        title="T"
        body="b"
        code="c"
        framed
        actions={<a href="/">Ir</a>}
      />,
    )

    expect(document.querySelector('[data-slot="card"]')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir' }).parentElement?.className).toContain('*:w-full')
  })

  it('E3 moves the focus to the title only when asked', () => {
    const { rerender } = render(<ErrorBlock status="info" title="Hola" body="a" code="b" />)
    const heading = screen.getByRole('heading', { name: 'Hola' })
    expect(document.activeElement).not.toBe(heading)

    rerender(<ErrorBlock status="info" title="Hola" body="a" code="b" focusTitle />)
    expect(document.activeElement).toBe(heading)
  })

  it('E4 takes the heading level of its place and the blue tint for info', () => {
    render(<ErrorBlock status="info" title="No existe" body="a" code="b" level="h2" />)

    const title = screen.getByRole('heading', { level: 2, name: 'No existe' })
    expect(title.parentElement?.querySelector('span')?.className).toContain('bg-info-bg')
  })
})
