import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AutoFieldResult } from './test-support/planned.test-support'
import { loadAutoField } from './test-support/planned.test-support'

const LABELS = {
  edit: 'Editar',
  hint: 'Enter guarda',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar cambios',
}

describe('AutoField spaces', () => {
  async function save(keepSpaces: boolean) {
    const AutoField = await loadAutoField()
    const onSave = vi.fn<(value: string) => AutoFieldResult>(() => ({ status: 'saved' }))
    render(
      <AutoField
        label="Nombre"
        value="Nave 1"
        onSave={onSave}
        labels={LABELS}
        keepSpaces={keepSpaces}
      />,
    )
    const input = screen.getByRole('textbox', { name: 'Nombre' })
    fireEvent.change(input, { target: { value: '  Zona  Norte ' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    return onSave
  }

  it('collapses the spaces inside by default', async () => {
    const onSave = await save(false)

    expect(onSave).toHaveBeenCalledWith('Zona Norte')
  })

  it('keeps the spaces inside, trimming only the ends, when the datum asks for it', async () => {
    const onSave = await save(true)

    expect(onSave).toHaveBeenCalledWith('Zona  Norte')
  })
})
