import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Input } from '../../input/input'
import { Select } from '../../select/select'
import { loadAutoField, loadEditGroup, loadEditSurface } from '../_shared/planned.test-support'

// Ticket 542, E8: data that only make sense together save together, with the save bar of size group under them.
afterEach(() => {
  vi.restoreAllMocks()
})

const LABEL = 'Número de manejo y nombre en pantalla'
const LABELS = {
  text: 'Número de manejo y nombre sin guardar',
  cancel: 'Cancelar',
  save: 'Guardar',
  saving: 'Guardando…',
}

async function setup(props: { dirty?: boolean; busy?: boolean } = {}) {
  const EditGroup = await loadEditGroup()
  const onSave = vi.fn()
  const onCancel = vi.fn()
  const view = render(
    <EditGroup label={LABEL} dirty onSave={onSave} onCancel={onCancel} labels={LABELS} {...props}>
      <Input aria-label="Número de manejo" />
      <Select aria-label="Nombre en pantalla">
        <option>Crotal</option>
      </Select>
    </EditGroup>,
  )

  return { onSave, onCancel, ...view }
}

describe('EditGroup', () => {
  it('E8 of ticket 542 it is a group named by its label and holds its fields', async () => {
    await setup({ dirty: false })

    const group = screen.getByRole('group', { name: LABEL })

    expect(within(group).getByRole('textbox', { name: 'Número de manejo' })).toBeTruthy()
    expect(within(group).getByRole('combobox', { name: 'Nombre en pantalla' })).toBeTruthy()
  })

  it('E8 of ticket 542 clean, there is no bar', async () => {
    await setup({ dirty: false })

    expect(screen.getByRole('group', { name: LABEL })).toBeTruthy()
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('E8 of ticket 542 dirty, the bar of the group size comes under the fields, static, with Cancelar and Guardar', async () => {
    const { container } = await setup()

    const region = screen.getByRole('region', { name: LABELS.text })
    const last = screen.getByRole('combobox', { name: 'Nombre en pantalla' })

    expect(last.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(container.querySelector('.sticky')).toBeNull()
    expect(within(region).getByRole('button', { name: 'Cancelar' })).toBeTruthy()
    expect(within(region).getByRole('button', { name: 'Guardar' })).toBeTruthy()
  })

  it('E8 of ticket 542 Cancelar calls onCancel at once, with no question, and Guardar calls onSave', async () => {
    const { onSave, onCancel } = await setup()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onSave).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('E8 of ticket 542 busy, the bar reads Guardando… and a second press does not save again', async () => {
    const { onSave } = await setup({ busy: true })

    fireEvent.click(screen.getByRole('button', { name: LABELS.saving }))

    expect(onSave).not.toHaveBeenCalled()
  })

  it('E8 of ticket 542 on a read-only surface there is no bar, even dirty', async () => {
    const EditGroup = await loadEditGroup()
    const { EditSurface } = await loadEditSurface()
    render(
      <EditSurface type="settings" readOnly>
        <EditGroup label={LABEL} dirty onSave={vi.fn()} onCancel={vi.fn()} labels={LABELS}>
          <input aria-label="Número de manejo" />
        </EditGroup>
      </EditSurface>,
    )

    expect(screen.getByRole('group', { name: LABEL })).toBeTruthy()
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('E8 of ticket 542 inside a settings page or a record its plain Input and Select do not throw', async () => {
    const EditGroup = await loadEditGroup()
    const { EditSurface } = await loadEditSurface()
    // Without the group these throw (E6); the group is a form surface for what it holds.
    for (const type of ['settings', 'record'] as const) {
      expect(() =>
        render(
          <EditSurface type={type}>
            <EditGroup
              label={LABEL}
              dirty={false}
              onSave={vi.fn()}
              onCancel={vi.fn()}
              labels={LABELS}
            >
              <Input aria-label="Número de manejo" />
              <Select aria-label="Nombre en pantalla">
                <option>Crotal</option>
              </Select>
            </EditGroup>
          </EditSurface>,
        ),
      ).not.toThrow()
    }
  })

  it('E8 of ticket 542 a piece that saves itself inside the group throws', async () => {
    const EditGroup = await loadEditGroup()
    const AutoField = await loadAutoField()
    const { EditSurface } = await loadEditSurface()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() =>
      render(
        <EditSurface type="settings">
          <EditGroup
            label={LABEL}
            dirty={false}
            onSave={vi.fn()}
            onCancel={vi.fn()}
            labels={LABELS}
          >
            <AutoField
              label="Nombre"
              value="Nave 1"
              onSave={() => ({ status: 'saved' })}
              labels={{
                edit: 'Editar',
                hint: 'Enter guarda',
                saved: 'Guardado',
                save: 'Guardar',
                discard: 'Descartar cambios',
              }}
            />
          </EditGroup>
        </EditSurface>,
      ),
    ).toThrow()
  })

  it('E8 of ticket 542 the screen keeps the values: changing shows the bar and Cancelar puts both back', async () => {
    const EditGroup = await loadEditGroup()
    const SAVED = { handling: 'sí', name: 'Crotal' }

    function Settings() {
      const [draft, setDraft] = useState(SAVED)
      const dirty = draft.handling !== SAVED.handling || draft.name !== SAVED.name

      return (
        <EditGroup
          label={LABEL}
          dirty={dirty}
          onSave={vi.fn()}
          onCancel={() => setDraft(SAVED)}
          labels={LABELS}
        >
          <Select
            aria-label="Número de manejo"
            value={draft.handling}
            onChange={(event) => setDraft({ ...draft, handling: event.target.value })}
          >
            <option value="sí">Usamos número de manejo</option>
            <option value="no">No usamos número de manejo</option>
          </Select>
          <Select
            aria-label="Nombre en pantalla"
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          >
            <option value="Crotal">Crotal</option>
            <option value="El crotal entero">El crotal entero</option>
          </Select>
        </EditGroup>
      )
    }
    render(<Settings />)

    const handling = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Número de manejo' })
    const name = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Nombre en pantalla' })

    expect(screen.queryByRole('region')).toBeNull()
    fireEvent.change(handling, { target: { value: 'no' } })
    fireEvent.change(name, { target: { value: 'El crotal entero' } })
    expect(screen.getByRole('region', { name: LABELS.text })).toBeTruthy()
    expect(name.value).toBe('El crotal entero')

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(handling.value).toBe('sí')
    expect(name.value).toBe('Crotal')
    expect(screen.queryByRole('region')).toBeNull()
  })
})
