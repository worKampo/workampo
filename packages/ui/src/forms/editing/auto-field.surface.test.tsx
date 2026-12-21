import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AutoFieldResult } from './test-support/planned.test-support'
import { loadAutoField, loadEditSurface } from './test-support/planned.test-support'

afterEach(() => {
  vi.restoreAllMocks()
})

const LABELS = {
  edit: 'Editar nombre de la empresa',
  hint: 'Enter guarda, Esc deja lo que había',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar cambios',
}
const LABEL = 'Nombre de la empresa'

type Save = (value: string) => Promise<AutoFieldResult> | AutoFieldResult

const flush = () => act(async () => {})

describe('AutoField inside an edit surface', () => {
  it('E9 inside a read-only settings surface it is a data field too', async () => {
    const AutoField = await loadAutoField()
    const { EditSurface } = await loadEditSurface()
    const { container } = render(
      <EditSurface type="settings" readOnly>
        <AutoField label={LABEL} value="Nave 1" onSave={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )

    expect(screen.getByText('Nave 1')).toBeTruthy()
    expect(container.querySelector('input')).toBeNull()
  })

  it('E1 of ticket 542 inside a record it renders as an editable field and does not throw', async () => {
    const AutoField = await loadAutoField()
    const { EditSurface } = await loadEditSurface()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <EditSurface type="record">
        <AutoField label={LABEL} value="Nave 1" onSave={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )

    expect(screen.getByRole('textbox', { name: LABEL })).toBeTruthy()
  })

  it('E1 of ticket 542 inside a record, Enter saves the new name and shows the ✓', async () => {
    const AutoField = await loadAutoField()
    const { EditSurface } = await loadEditSurface()
    const onSave = vi.fn<Save>(() => ({ status: 'saved' }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <EditSurface type="record">
        <AutoField label={LABEL} value="Nave 1" onSave={onSave} labels={LABELS} />
      </EditSurface>,
    )
    const input = screen.getByRole<HTMLInputElement>('textbox', {
      name: LABEL,
    })

    fireEvent.change(input, { target: { value: 'Nave 2' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('Nave 2')
    expect(screen.getByRole('status', { name: LABELS.saved })).toBeTruthy()
  })

  it('inside a form it throws: there the data save together', async () => {
    const AutoField = await loadAutoField()
    const { EditSurface } = await loadEditSurface()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() =>
      render(
        <EditSurface type="form">
          <AutoField label={LABEL} value="Nave 1" onSave={vi.fn()} labels={LABELS} />
        </EditSurface>,
      ),
    ).toThrow()
  })

  it('inside a settings page it renders as an editable field', async () => {
    const AutoField = await loadAutoField()
    const { EditSurface } = await loadEditSurface()
    render(
      <EditSurface type="settings">
        <AutoField label={LABEL} value="Nave 1" onSave={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )

    expect(screen.getByRole('textbox', { name: LABEL })).toBeTruthy()
  })
})
