import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Form } from '../../form/form'
import { Input } from '../../input/input'
import { Select } from '../../select/select'
import { loadAutoField, loadEditSurface } from '../_shared/planned.test-support'

afterEach(() => {
  vi.restoreAllMocks()
})

async function probe() {
  const { EditSurface, useEditSurface } = await loadEditSurface()

  function Probe() {
    const surface = useEditSurface()

    return <output data-testid="surface">{surface ? JSON.stringify(surface) : 'none'}</output>
  }

  return { EditSurface, Probe }
}

describe('EditSurface', () => {
  it('E1 outside any surface, useEditSurface is null', async () => {
    const { Probe } = await probe()
    render(<Probe />)

    expect(screen.getByTestId('surface').textContent).toBe('none')
  })

  it('E1 inside, it gives its type and not read-only by default', async () => {
    const { EditSurface, Probe } = await probe()
    render(
      <EditSurface type="record">
        <Probe />
      </EditSurface>,
    )

    expect(JSON.parse(screen.getByTestId('surface').textContent ?? '')).toEqual({
      type: 'record',
      readOnly: false,
    })
  })

  it('E9 inside, it gives read-only and the type of a settings page', async () => {
    const { EditSurface, Probe } = await probe()
    render(
      <EditSurface type="settings" readOnly>
        <Probe />
      </EditSurface>,
    )

    expect(JSON.parse(screen.getByTestId('surface').textContent ?? '')).toEqual({
      type: 'settings',
      readOnly: true,
    })
  })

  it('E1 a Form inside a record does not take the focus, even with the default', async () => {
    const { EditSurface } = await probe()
    render(
      <EditSurface type="record">
        <Form aria-label="Ficha">
          <input aria-label="Nombre" />
        </Form>
      </EditSurface>,
    )

    expect(document.activeElement).toBe(document.body)
  })

  it('E2 a Form inside a form surface takes the focus on its first field', async () => {
    const { EditSurface, Probe } = await probe()
    render(
      <EditSurface type="form">
        <Probe />
        <Form aria-label="Invitar">
          <input aria-label="Nombre" />
        </Form>
      </EditSurface>,
    )

    expect(screen.getByTestId('surface').textContent).toContain('"form"')
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Nombre' }))
  })

  // Ticket 542, E6: the surface does not let two ways of saving mix.
  it('E6 of ticket 542 a loose Input inside a record throws in test mode', async () => {
    const { EditSurface } = await probe()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() =>
      render(
        <EditSurface type="record">
          <Input aria-label="Nombre" />
        </EditSurface>,
      ),
    ).toThrow()
  })

  it('E6 of ticket 542 a loose Select inside a record throws in test mode', async () => {
    const { EditSurface } = await probe()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() =>
      render(
        <EditSurface type="record">
          <Select aria-label="Tipo">
            <option>Nave</option>
          </Select>
        </EditSurface>,
      ),
    ).toThrow()
  })

  it('E6 of ticket 542 a loose Input or Select inside a settings page throws too', async () => {
    const { EditSurface } = await probe()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() =>
      render(
        <EditSurface type="settings">
          <Input aria-label="Nombre" />
        </EditSurface>,
      ),
    ).toThrow()
    expect(() =>
      render(
        <EditSurface type="settings">
          <Select aria-label="Tipo">
            <option>Nave</option>
          </Select>
        </EditSurface>,
      ),
    ).toThrow()
  })

  it('E6 of ticket 542 an Input inside a Form inside a record does not throw: a Form is a form surface', async () => {
    const { EditSurface } = await probe()

    expect(() =>
      render(
        <EditSurface type="record">
          <Form aria-label="Tramo">
            <Input aria-label="Nombre" />
            <Select aria-label="Tipo">
              <option>Nave</option>
            </Select>
          </Form>
        </EditSurface>,
      ),
    ).not.toThrow()
  })

  it('E6 of ticket 542 an Input or Select inside a form surface does not throw', async () => {
    const { EditSurface } = await probe()

    expect(() =>
      render(
        <EditSurface type="form">
          <Input aria-label="Nombre" />
          <Select aria-label="Tipo">
            <option>Nave</option>
          </Select>
        </EditSurface>,
      ),
    ).not.toThrow()
  })

  it('E6 of ticket 542 outside any surface an Input and a Select do not throw', () => {
    expect(() =>
      render(
        <>
          <Input aria-label="Nombre" />
          <Select aria-label="Tipo">
            <option>Nave</option>
          </Select>
        </>,
      ),
    ).not.toThrow()
  })

  it('E6 of ticket 542 an AutoField inside a Form inside a record throws', async () => {
    const { EditSurface } = await probe()
    const AutoField = await loadAutoField()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() =>
      render(
        <EditSurface type="record">
          <Form aria-label="Tramo">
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
          </Form>
        </EditSurface>,
      ),
    ).toThrow()
  })

  it('E6 of ticket 542 an AutoField inside a form surface throws', async () => {
    const { EditSurface } = await probe()
    const AutoField = await loadAutoField()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() =>
      render(
        <EditSurface type="form">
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
        </EditSurface>,
      ),
    ).toThrow()
  })
})
