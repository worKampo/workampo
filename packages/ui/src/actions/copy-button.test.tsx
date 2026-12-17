import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentType } from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as actions from './actions'

// CopyButton does not exist yet (ticket #359, T2): it is read from the barrel by name, so these compile now and fail until it is built.
type CopyButtonProps = { label: string; onCopy: () => void; className?: string }
const CopyButton = (actions as Record<string, unknown>).CopyButton as ComponentType<CopyButtonProps>

describe('CopyButton', () => {
  it.fails('@id:companies-359-1 E1 is an icon button named by its label that only calls onCopy', () => {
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

  it.fails('@id:companies-359-1 E1 is a quiet icon button of the design system, with a tooltip of its label', async () => {
    render(<CopyButton label="Copiar enlace" onCopy={() => undefined} className="extra" />)

    const button = screen.getByRole('button', { name: 'Copiar enlace' })
    expect(button.className).toContain('hover:bg-nav-hover')
    expect(button.className).toContain('size-8')
    expect(button.className).toContain('pointer-coarse:size-11')
    expect(button.className).toContain('extra')
    fireEvent.focus(button)

    expect((await screen.findByRole('tooltip')).textContent).toBe('Copiar enlace')
  })

  it.fails('@id:companies-359-1 E1 takes any label, long or in another script, as its name', () => {
    const label = 'Copiar el enlace de «Cooperativa Ñandú 日本 — Sociedad Limitada» '
      .repeat(3)
      .trim()
    render(<CopyButton label={label} onCopy={() => undefined} />)

    expect(screen.getByRole('button', { name: label })).toBeTruthy()
  })
})
