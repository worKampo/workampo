import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button, buttonClassName } from './button'
import { loadPlannedButton } from './test-support/planned.test-support'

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

it.fails('the destructive-outline variant has a --neg border and text and fills --neg on hover (ticket 542)', async () => {
  const { Button } = await loadPlannedButton()

  render(<Button variant="destructive-outline">Desactivar…</Button>)

  const classes = screen.getByRole('button', { name: 'Desactivar…' }).className.split(/\s+/)

  expect(classes).toContain('border-neg-border')
  expect(classes).toContain('text-neg')
  expect(classes).toContain('hover:bg-neg')
  expect(classes).not.toContain('bg-ui')
})
