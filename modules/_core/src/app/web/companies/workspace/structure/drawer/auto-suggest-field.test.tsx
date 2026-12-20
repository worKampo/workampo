import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { AutoFieldResult } from '@workampo/ui/forms'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AutoSuggestField } from './auto-suggest-field'

afterEach(cleanup)

type Save = (text: string) => Promise<AutoFieldResult>

const field = (value: string, onSave: Save) => (
  <AutoSuggestField label="Tipo" value={value} suggestions={['Sede']} onSave={onSave} />
)

function setup(onSave: Save, value = 'Sede') {
  const view = render(field(value, onSave))
  const input = screen.getByRole<HTMLInputElement>('combobox', { name: 'Tipo' })
  const type = (text: string) => fireEvent.change(input, { target: { value: text } })

  return { input, type, again: (next: string) => view.rerender(field(next, onSave)) }
}

const settle = () => act(async () => {})

describe('AutoSuggestField', () => {
  it('shows what the screen passes after a save, not the text saved', async () => {
    const { input, type, again } = setup(async () => ({ status: 'saved' }))
    input.focus()
    type('Almacén')
    fireEvent.keyDown(input, { key: 'Enter' })
    await settle()
    again('Almacén')
    again('Planta')

    expect(input.value).toBe('Planta')
  })

  it('keeps what was typed while a save was in flight, and saves it when the person has left', async () => {
    const answers: ((result: AutoFieldResult) => void)[] = []
    const onSave = vi.fn<Save>(() => new Promise((resolve) => answers.push(resolve)))
    const { input, type } = setup(onSave)
    input.focus()
    type('A')
    fireEvent.keyDown(input, { key: 'Enter' })
    type('B')
    input.blur()
    expect(onSave).toHaveBeenCalledTimes(1)
    onSave.mockImplementation(async () => ({ status: 'saved' }))

    await act(async () => answers[0]?.({ status: 'saved' }))

    expect(input.value).toBe('B')
    expect(onSave).toHaveBeenLastCalledWith('B')
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it('a failed save puts back the saved value with no error', async () => {
    const { input, type } = setup(async () => ({ status: 'failed' }))
    input.focus()
    type('Almacén')
    fireEvent.keyDown(input, { key: 'Enter' })
    await settle()

    expect(input.value).toBe('Sede')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a refused text stays with its message', async () => {
    const { input, type } = setup(async () => ({ status: 'invalid', error: 'Muy largo' }))
    input.focus()
    type('Almacén')
    fireEvent.keyDown(input, { key: 'Enter' })
    await settle()

    expect(input.value).toBe('Almacén')
    expect(screen.getByText('Muy largo')).toBeTruthy()
  })
})
