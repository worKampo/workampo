import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { loadPlannedButton } from '../_shared/planned.test-support'
import { Button, buttonClassName } from './button'

describe('Button', () => {
  it('is a plain button by default, so it never submits a form by accident', () => {
    render(<Button>Continue</Button>)

    const button = screen.getByRole('button', { name: 'Continue' })

    expect(button.getAttribute('type')).toBe('button')
    expect(button.className).toContain('bg-ui')
  })

  it('takes the type, variant and extra classes it is given', () => {
    render(
      <Button type="submit" variant="secondary" className="w-full">
        Send
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Send' })

    expect(button.getAttribute('type')).toBe('submit')
    expect(button.className).toContain('border-border-hard')
    expect(button.className).toContain('w-full')
  })

  it('a long one has a least height, not a fixed one, so its label is never cut', () => {
    render(<Button size="long">Seguir como ana.garcia@example.com</Button>)

    const classes = screen.getByRole('button').className.split(/\s+/)

    expect(classes).toContain('min-h-9')
    expect(classes).toContain('wrap-anywhere')
    expect(classes).not.toContain('h-9')
  })

  it('styles a link that navigates like a button', () => {
    render(
      <a href="/api/sessions/google" className={buttonClassName({ variant: 'secondary' })}>
        Continue with Google
      </a>,
    )

    const link = screen.getByRole('link', { name: 'Continue with Google' })

    expect(link.className).toContain('border-border-hard')
  })
})

it('the subtle variant has no border until hover, and a soft one on touch (ticket 93, decision 8)', async () => {
  render(<Button variant="subtle">Copy</Button>)

  const button = screen.getByRole('button', { name: 'Copy' })

  expect(button.className).toContain('border-transparent')
  expect(button.className).toContain('hover:border-border-hard')
  expect(button.className).toContain('hover:text-text')
  expect(button.className).toContain('pointer-coarse:border-border')
  expect(button.className).not.toContain('bg-ui')
})

it('a busy button keeps its ink and focus and draws a spinner that stops with reduced motion (ticket 208)', () => {
  render(<Button aria-busy>Create company</Button>)

  const button = screen.getByRole('button', { name: 'Create company' })
  const classes = button.className.split(/\s+/)

  expect(classes).toContain('bg-ui')
  expect(button.className).not.toContain('opacity')
  expect(button.hasAttribute('disabled')).toBe(false)
  expect(classes).toContain('aria-busy:before:animate-spin')
  expect(classes).toContain('motion-reduce:aria-busy:before:animate-none')
})

it('a busy button draws its spinner in blue, except on ink and red where blue does not show (ticket 313)', () => {
  render(
    <>
      <Button variant="secondary" aria-busy>
        Secondary
      </Button>
      <Button aria-busy>Primary</Button>
      <Button variant="danger" aria-busy>
        Danger
      </Button>
    </>,
  )

  const classes = (name: string) => screen.getByRole('button', { name }).className.split(/\s+/)

  expect(classes('Secondary')).toContain('aria-busy:before:border-info')
  expect(classes('Primary')).toContain('aria-busy:before:border-current')
  expect(classes('Primary')).not.toContain('aria-busy:before:border-info')
  expect(classes('Danger')).toContain('aria-busy:before:border-current')
})

it('a secondary icon button has no border with a mouse, shows it on hover and while its menu is open, and keeps it on touch (ticket 313)', () => {
  render(<Button variant="secondary" size="icon" aria-label="Filtros" />)

  const classes = screen.getByRole('button', { name: 'Filtros' }).className.split(/\s+/)

  expect(classes).toContain('border-transparent')
  expect(classes).toContain('hover:border-border-hard')
  expect(classes).toContain('aria-expanded:border-border-hard')
  expect(classes).toContain('pointer-coarse:border-border-hard')
})

it('the destructive-outline variant has a --neg border and text and fills --neg on hover (ticket 542)', async () => {
  const { Button } = await loadPlannedButton()

  render(<Button variant="destructive-outline">Desactivar…</Button>)

  const classes = screen.getByRole('button', { name: 'Desactivar…' }).className.split(/\s+/)

  expect(classes).toContain('border-neg-border')
  expect(classes).toContain('text-neg')
  expect(classes).toContain('hover:bg-neg')
  expect(classes).not.toContain('bg-ui')
})

it('the secondary button fills with ink at 7 % on hover and the quiet one at 10 %, with no colour (ticket 543)', () => {
  render(
    <>
      <Button variant="secondary">Cancelar</Button>
      <Button variant="secondary" size="icon" aria-label="Exportar" />
      <Button variant="quiet" size="icon" aria-label="Cerrar" />
      <Button>Guardar</Button>
      <Button variant="danger">Eliminar</Button>
    </>,
  )

  const classes = (name: string) => screen.getByRole('button', { name }).className.split(/\s+/)

  expect(classes('Cancelar')).toContain('hover:bg-text/7')
  expect(classes('Cancelar')).toContain('hover:border-text')
  expect(classes('Cancelar')).toContain('hover:text-text')
  expect(classes('Exportar')).toContain('hover:bg-text/7')
  expect(classes('Cerrar')).toContain('hover:bg-text/10')
  // The primary and the danger button keep their own hover.
  expect(classes('Guardar')).toContain('hover:bg-ui-hover')
  expect(classes('Guardar')).not.toContain('hover:bg-text/7')
  expect(classes('Eliminar')).not.toContain('hover:bg-text/7')
})

it('every button sinks when pressed, but not when disabled or busy, and not with reduced motion (ticket 543)', () => {
  render(
    <>
      <Button variant="primary">Guardar</Button>
      <Button variant="secondary">Cancelar</Button>
      <Button variant="quiet" size="icon" aria-label="Cerrar" />
    </>,
  )

  const press = 'btn-press'

  for (const name of ['Guardar', 'Cancelar', 'Cerrar']) {
    expect(screen.getByRole('button', { name }).className.split(/\s+/)).toContain(press)
  }
  expect(buttonClassName({ variant: 'danger' })).toContain(press)
})
