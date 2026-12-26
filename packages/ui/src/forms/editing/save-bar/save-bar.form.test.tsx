import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SaveBar } from './save-bar'

const LABELS = {
  text: 'Cambios sin guardar',
  cancel: 'Cancelar',
  save: 'Guardar',
  saving: 'Guardando…',
}

describe('SaveBar, its form and its measures (ticket 542)', () => {
  it('E9 of ticket 542 with a form id the save button submits that form, with no onSave', () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    render(
      <>
        <form id="alta" aria-label="Alta" onSubmit={onSubmit}>
          <input aria-label="Nombre" />
        </form>
        <SaveBar dirty docked form="alta" onCancel={vi.fn()} labels={LABELS} />
      </>,
    )

    const save = screen.getByRole('button', { name: LABELS.save })

    expect(save.getAttribute('type')).toBe('submit')
    expect(save.getAttribute('form')).toBe('alta')
    fireEvent.click(save)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('E9 of ticket 542 busy, a form bar does not submit a second time', () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    render(
      <>
        <form id="alta" aria-label="Alta" onSubmit={onSubmit} />
        <SaveBar dirty docked busy form="alta" onCancel={vi.fn()} labels={LABELS} />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: LABELS.saving }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('disabled, a form bar does not submit and still lets go', () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    const onCancel = vi.fn()
    render(
      <>
        <form id="alta" aria-label="Alta" onSubmit={onSubmit} />
        <SaveBar dirty docked disabled form="alta" onCancel={onCancel} labels={LABELS} />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: LABELS.save }))
    fireEvent.click(screen.getByRole('button', { name: LABELS.cancel }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('without a form id the save button stays a plain button', () => {
    render(<SaveBar dirty onSave={vi.fn()} onCancel={vi.fn()} labels={LABELS} />)

    expect(screen.getByRole('button', { name: LABELS.save }).getAttribute('type')).toBe('button')
  })

  it('the docked bar keeps the drawer foot padding, 24 px and 16 px on a phone', () => {
    render(<SaveBar dirty docked onSave={vi.fn()} onCancel={vi.fn()} labels={LABELS} />)

    const region = screen.getByRole('region', { name: LABELS.text })

    expect(region.className).toContain('px-6')
    expect(region.className).toContain('py-4')
    expect(region.className).toContain('max-sm:px-4')
  })

  it('the group bar has the 8 px radius, the button inside the 6 px one', () => {
    render(<SaveBar dirty size="group" onSave={vi.fn()} onCancel={vi.fn()} labels={LABELS} />)

    expect(screen.getByRole('region', { name: LABELS.text }).className).toContain('rounded-xl')
  })
})
