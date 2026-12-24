import { act, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { expect, it } from 'vitest'
import { AutoField } from './auto-field'
import type { AutoFieldHandle } from './auto-field.types'

// Ticket #662: the screen undid what the field saved, and the value of before is already the one it passes.
const LABELS = {
  edit: 'Editar',
  hint: 'Enter guarda',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar',
}

async function saved() {
  const handle = createRef<AutoFieldHandle>()
  render(
    <>
      <AutoField
        handle={handle}
        label="Nombre"
        value="Nave 1"
        labels={LABELS}
        onSave={() => ({ status: 'saved' })}
      />
      <button type="button">Otro</button>
    </>,
  )
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })
  fireEvent.change(input, { target: { value: 'Nave 2' } })
  await act(async () => fireEvent.keyDown(input, { key: 'Enter' }))
  expect(input.value).toBe('Nave 2')

  return { input, putBack: () => act(() => handle.current?.putBack()) }
}

it('shows the value of before again, with the focus nobody has', async () => {
  const { input, putBack } = await saved()
  input.blur()

  putBack()

  expect(input.value).toBe('Nave 1')
  expect(document.activeElement).toBe(input)
})

it('takes the focus from nobody, and leaves what was being written', async () => {
  const { input, putBack } = await saved()
  fireEvent.change(input, { target: { value: 'Nave 3' } })
  const other = screen.getByRole('button', { name: 'Otro' })
  act(() => other.focus())

  putBack()

  expect(document.activeElement).toBe(other)
  expect(input.value).toBe('Nave 3')
})
