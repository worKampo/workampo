import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AutoField } from './auto-field'
import type { AutoFieldResult } from './auto-field.types'

afterEach(cleanup)

const labels = {
  edit: 'Editar el tipo',
  hint: 'Enter guarda',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar cambios',
}

function setup(result: AutoFieldResult = { status: 'saved' }) {
  const onSave = vi.fn(async (): Promise<AutoFieldResult> => result)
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
  it('@id:companies-613-7 a picked suggestion saves and the field says so', async () => {
    const { onSave } = setup()

    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: 'Área' }))
    })

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Área')
    expect(screen.getByRole('status', { name: 'Guardado' })).toBeTruthy()
  })

  it('@id:companies-613-8 a typed text shows ✓ and ✕, and ✕ puts back what was saved', () => {
    const { input, onSave } = setup()
    fireEvent.change(input, { target: { value: 'Planta' } })
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Descartar cambios' }))

    expect(input.value).toBe('Sede')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('@id:companies-613-7 picking another type replaces a typed one and saves it with no ✓', async () => {
    const { input, onSave } = setup()
    fireEvent.change(input, { target: { value: 'Ár' } })

    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: 'Área' }))
    })

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Área')
    expect(screen.getByRole('status', { name: 'Guardado' })).toBeTruthy()
  })

  it.each([
    ['Enter', (input: HTMLInputElement) => fireEvent.keyDown(input, { key: 'Enter' })],
    ['✓', () => fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))],
    ['leaving', (input: HTMLInputElement) => input.blur()],
  ])('@id:companies-613-8 %s saves a typed type', async (_how, save) => {
    const { input, onSave } = setup()
    fireEvent.change(input, { target: { value: 'Ár' } })

    await act(async () => {
      save(input)
    })

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Ár')
    expect(screen.getByRole('status', { name: 'Guardado' })).toBeTruthy()
  })

  it('@id:companies-613-8 the first Esc only closes the list, the second puts back what was saved', () => {
    const { input, onSave } = setup()
    fireEvent.change(input, { target: { value: 'Ár' } })
    expect(screen.getByRole('option', { name: 'Área' })).toBeTruthy()

    fireEvent.keyDown(input, { key: 'Escape' })

    expect(screen.queryByRole('option')).toBeNull()
    expect(input.value).toBe('Ár')

    fireEvent.keyDown(input, { key: 'Escape' })

    expect(input.value).toBe('Sede')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('@id:companies-613-8 a refused type stays in the field with its error', async () => {
    const error = 'El tipo es demasiado largo'
    const { input } = setup({ status: 'invalid', error })
    fireEvent.change(input, { target: { value: 'Planta' } })

    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })

    expect(input.value).toBe('Planta')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText(error)).toBeTruthy()
  })

  it('shows what was saved when the screen keeps it written another way', async () => {
    const { input, onSave } = setup({ status: 'saved', value: 'Sede' })
    act(() => input.focus())
    fireEvent.change(input, { target: { value: 'sede' } })

    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })

    expect(input.value).toBe('Sede')
    expect(document.activeElement).not.toBe(input)
    expect(onSave).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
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
