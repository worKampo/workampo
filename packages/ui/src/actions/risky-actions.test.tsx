import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { loadPlannedButton, loadRiskyActions } from './test-support/planned.test-support'

// Ticket 542, E7: risky actions are one line of small buttons that open their dialog. `risky-actions.tsx` does not
// exist yet, so each test is `it.fails` until T6 builds it (docs/design/components.md, "Risky actions").
const LABEL = 'Acciones de riesgo'
const TEXT = 'Desactivar Finca El Robledal…'

describe('RiskyActions', () => {
  it.fails('E7 of ticket 542 the group is named by its label and holds the link of the action', async () => {
    const { RiskyActions, RiskyAction } = await loadRiskyActions()
    render(
      <RiskyActions label={LABEL}>
        <RiskyAction>{TEXT}</RiskyAction>
      </RiskyActions>,
    )

    const group = screen.getByRole('group', { name: LABEL })

    expect(within(group).getAllByRole('button')).toHaveLength(1)
    expect(within(group).getByRole('button', { name: TEXT })).toBeTruthy()
    expect(group.textContent).toBe(TEXT)
  })

  it.fails('E7 of ticket 542 pressing the link calls onClick and the link announces a dialog', async () => {
    const { RiskyActions, RiskyAction } = await loadRiskyActions()
    const onClick = vi.fn()
    render(
      <RiskyActions label={LABEL}>
        <RiskyAction onClick={onClick}>{TEXT}</RiskyAction>
      </RiskyActions>,
    )

    const link = screen.getByRole('button', { name: TEXT })

    expect(link.getAttribute('aria-haspopup')).toBe('dialog')
    fireEvent.click(link)

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it.fails('the link is a plain button, not a submit', async () => {
    const { RiskyActions, RiskyAction } = await loadRiskyActions()
    render(
      <RiskyActions label={LABEL}>
        <RiskyAction>{TEXT}</RiskyAction>
      </RiskyActions>,
    )

    expect(screen.getByRole('button', { name: TEXT }).getAttribute('type')).toBe('button')
  })

  it.fails('danger is the default tone with the Danger outline variant, neutral the Secondary one, both small', async () => {
    const { buttonClassName } = await loadPlannedButton()
    const { RiskyActions, RiskyAction } = await loadRiskyActions()
    render(
      <RiskyActions label={LABEL}>
        <RiskyAction>Eliminar empresa…</RiskyAction>
        <RiskyAction tone="neutral">Transferir la propiedad…</RiskyAction>
      </RiskyActions>,
    )

    const classes = (name: string) => screen.getByRole('button', { name }).className.split(/\s+/)
    const has = (name: string, style: { variant: string; size: string }) =>
      buttonClassName(style)
        .split(/\s+/)
        .every((cls) => classes(name).includes(cls))

    expect(has('Eliminar empresa…', { variant: 'destructive-outline', size: 'small' })).toBe(true)
    expect(has('Transferir la propiedad…', { variant: 'secondary', size: 'small' })).toBe(true)
    expect(classes('Transferir la propiedad…')).not.toContain('text-neg')
  })

  it.fails('the actions are buttons, not links: no underline, 8 px apart', async () => {
    const { RiskyActions, RiskyAction } = await loadRiskyActions()
    render(
      <RiskyActions label={LABEL}>
        <RiskyAction>Suspender…</RiskyAction>
        <RiskyAction>Eliminar…</RiskyAction>
      </RiskyActions>,
    )

    const group = screen.getByRole('group', { name: LABEL })

    for (const button of within(group).getAllByRole('button')) {
      expect(button.className).not.toContain('underline')
    }
    expect(group.className.split(/\s+/)).toContain('gap-2')
  })

  it.fails('several actions share the one group', async () => {
    const { RiskyActions, RiskyAction } = await loadRiskyActions()
    render(
      <RiskyActions label={LABEL}>
        <RiskyAction>Suspender…</RiskyAction>
        <RiskyAction>Eliminar…</RiskyAction>
      </RiskyActions>,
    )

    expect(screen.getAllByRole('group', { name: LABEL })).toHaveLength(1)
    expect(within(screen.getByRole('group', { name: LABEL })).getAllByRole('button')).toHaveLength(
      2,
    )
  })
})
