import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadTooltip } from '../../overlays/_shared/load-tooltip'
import { CopyButton } from './copy-button'
import { CopyLine } from './copy-button.line'

// The Radix chunk loads on the first focus; warmed here so a slow machine cannot outlast findByRole's 1 s.
beforeAll(async () => {
  await loadTooltip()
})

describe('CopyButton', () => {
  it('@id:companies-359-1 E1 is an icon button named by its label that only calls onCopy', () => {
    const onCopy = vi.fn()
    render(<CopyButton label="Copiar enlace" onCopy={onCopy} />)

    const button = screen.getByRole('button', { name: 'Copiar enlace' })
    fireEvent.click(button)

    expect(button.getAttribute('type')).toBe('button')
    expect(button.querySelector('svg')).toBeTruthy()
    // The icon has no text of its own: the name is the aria-label.
    expect(button.getAttribute('aria-label')).toBe('Copiar enlace')
    expect(button.textContent).toBe('')
    expect(onCopy).toHaveBeenCalledTimes(1)
  })

  it('@id:companies-359-1 E1 is a quiet icon button of the design system, with a tooltip of its label', async () => {
    render(<CopyButton label="Copiar enlace" onCopy={() => undefined} className="extra" />)

    const button = screen.getByRole('button', { name: 'Copiar enlace' })
    expect(button.className).toContain('hover:bg-text/10')
    expect(button.className).toContain('size-8')
    expect(button.className).toContain('pointer-coarse:size-11')
    expect(button.className).toContain('extra')
    fireEvent.focus(button)

    expect((await screen.findByRole('tooltip')).textContent).toBe('Copiar enlace')
  })

  it('@id:companies-359-1 E1 takes any label, long or in another script, as its name', () => {
    const label = 'Copiar el enlace de «Cooperativa Ñandú 日本 — Sociedad Limitada» '
      .repeat(3)
      .trim()
    render(<CopyButton label={label} onCopy={() => undefined} />)

    expect(screen.getByRole('button', { name: label })).toBeTruthy()
  })

  it('draws the chain for a link and two sheets for a datum', () => {
    render(
      <>
        <CopyButton label="Copiar enlace" onCopy={() => undefined} />
        <CopyButton label="Copiar email" icon="data" onCopy={() => undefined} />
      </>,
    )

    const sheets = (name: string) => screen.getByRole('button', { name }).querySelector('rect')
    expect(sheets('Copiar enlace')).toBeNull()
    expect(sheets('Copiar email')).toBeTruthy()
  })

  it('is always in sight unless it is an extra', () => {
    render(<CopyButton label="Copiar enlace" onCopy={() => undefined} />)

    expect(screen.getByRole('button').closest('.opacity-0')).toBeNull()
  })
})

describe('CopyLine', () => {
  it('@id:companies-685-8 its button shows with the pointer or the focus on the line, and always on touch', () => {
    const onCopy = vi.fn()
    render(
      <CopyLine label="Copiar email" onCopy={onCopy}>
        ana@example.com
      </CopyLine>,
    )

    const button = screen.getByRole('button', { name: 'Copiar email' })
    // Tailwind's classes carry the rule. The fade sits on a wrapper: the button keeps its press (ticket 543).
    const fade = button.parentElement as HTMLElement
    expect(fade.closest('.group\\/copy')?.textContent).toBe('ana@example.com')
    expect(fade.classList.contains('opacity-0')).toBe(true)
    for (const when of [
      'group-hover/copy',
      'group-focus-within/copy',
      'has-focus-visible',
      '[@media(hover:none)]',
    ])
      expect(fade.classList.contains(`${when}:opacity-100`)).toBe(true)
    expect(fade.classList.contains('motion-reduce:transition-none')).toBe(true)
    expect(button.className).not.toMatch(/(^|\s)transition-/)
    fireEvent.click(button)
    expect(onCopy).toHaveBeenCalledOnce()
  })

  it('a link is there to be copied: its button is always in sight, with the chain', () => {
    render(
      <CopyLine link label="Copiar dirección" onCopy={() => undefined}>
        app.test/c/northwind
      </CopyLine>,
    )

    const button = screen.getByRole('button', { name: 'Copiar dirección' })
    expect(button.closest('.opacity-0')).toBeNull()
    expect(button.querySelector('rect')).toBeNull()
  })
})
