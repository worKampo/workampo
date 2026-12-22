import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AutoField } from './auto-field'
import type { AutoFieldResult } from './auto-field-parts/types'

afterEach(cleanup)

const labels = {
  edit: 'Editar el tipo',
  hint: 'Enter guarda',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar cambios',
}

function setup() {
  const onSave = vi.fn(async (): Promise<AutoFieldResult> => ({ status: 'saved' }))
  render(
    <AutoField
      label="Tipo"
      value="Sede"
      suggestions={['Área', 'Sede']}
      labels={labels}
      onSave={onSave}
    />,
  )
  const input = screen.getByRole<HTMLInputElement>('combobox', { name: 'Tipo' })
  act(() => input.focus())

  return { input, onSave }
}

describe('AutoField with suggestions', () => {
  it('a picked suggestion saves and the field says so', async () => {
    const { onSave } = setup()

    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: 'Área' }))
    })

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Área')
    expect(screen.getByRole('status', { name: 'Guardado' })).toBeTruthy()
  })

  it('a typed text shows ✓ and ✕, and ✕ puts back what was saved', () => {
    const { input, onSave } = setup()
    fireEvent.change(input, { target: { value: 'Planta' } })
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Descartar cambios' }))

    expect(input.value).toBe('Sede')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('picking another type replaces a typed one and saves it with no ✓', async () => {
    const { input, onSave } = setup()
    fireEvent.change(input, { target: { value: 'Ár' } })

    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: 'Área' }))
    })

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Área')
    expect(screen.getByRole('status', { name: 'Guardado' })).toBeTruthy()
  })

  it('without suggestions there is nothing to pick from', () => {
    render(<AutoField label="Nombre" value="Sede" labels={labels} onSave={vi.fn()} />)
    const input = screen.getByRole('textbox', { name: 'Nombre' })

    act(() => input.focus())
    fireEvent.change(input, { target: { value: 'Se' } })
    fireEvent.keyDown(input, { key: 'ArrowDown' })

    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByRole('listbox', { hidden: true })).toBeNull()
    expect(screen.queryByRole('option', { hidden: true })).toBeNull()
  })
})
