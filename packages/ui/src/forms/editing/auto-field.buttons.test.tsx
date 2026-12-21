import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AutoFieldResult } from './test-support/planned.test-support'
import { loadAutoField } from './test-support/planned.test-support'

// Note 587: ✓ and ✕ answer a click, as Enter and Esc do.
const LABELS = {
  edit: 'Editar nombre de la empresa',
  hint: 'Enter guarda, Esc deja lo que había',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar cambios',
}
const LABEL = 'Nombre de la empresa'

type Save = (value: string) => Promise<AutoFieldResult> | AutoFieldResult

async function setup(onSave: Save = vi.fn<Save>(() => ({ status: 'saved' }))) {
  const AutoField = await loadAutoField()
  const view = render(<AutoField label={LABEL} value="Nave 1" onSave={onSave} labels={LABELS} />)
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: LABEL })
  const type = (value: string) => fireEvent.change(input, { target: { value } })
  const keys = () =>
    [...view.container.querySelectorAll('button[aria-label]')].map((key) =>
      key.getAttribute('aria-label'),
    )
  // A real press: the mouse down first (it must not take the focus from the field), then the click.
  const press = (name: string) => {
    const target = view.container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)
    if (!target) throw new Error(`no button «${name}»`)
    const kept = fireEvent.mouseDown(target)
    fireEvent.click(target)
    return kept
  }

  return { input, type, keys, press, onSave }
}

const flush = () => act(async () => {})

describe('AutoField ✓ and ✕', () => {
  it('are named buttons out of the tab order: with a keyboard, Enter and Esc are there', async () => {
    const { input, type } = await setup()

    input.focus()
    type('Nave 2')

    for (const name of [LABELS.save, LABELS.discard]) {
      expect(screen.getByRole('button', { name }).tabIndex).toBe(-1)
    }
  })

  it('a click on ✕ puts back the saved value without saving, and its press keeps the focus in the field', async () => {
    const { input, type, press, keys, onSave } = await setup()

    input.focus()
    type('Nave 2')
    const kept = press(LABELS.discard)
    await flush()

    // fireEvent returns false when the default (the focus moving to the button, a blur that saves) was prevented.
    expect(kept).toBe(false)
    expect(input.value).toBe('Nave 1')
    expect(keys()).toEqual([])
    expect(onSave).not.toHaveBeenCalled()
  })

  it('a click on ✓ saves the changed value once and shows the ✓ of saved', async () => {
    const { input, type, press, onSave } = await setup()

    input.focus()
    type('  Nave   2 ')
    const kept = press(LABELS.save)
    await flush()

    expect(kept).toBe(false)
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('Nave 2')
    expect(screen.getByRole('status', { name: LABELS.saved })).toBeTruthy()
  })

  it('with a refused value only ✕ shows, and a click on it brings the saved value back', async () => {
    const error = 'El nombre no puede estar vacío'
    const { input, type, press, keys } = await setup(
      vi.fn<Save>(() => ({ status: 'invalid', error })),
    )

    input.focus()
    type('')
    press(LABELS.save)
    await flush()

    expect(screen.getByText(error)).toBeTruthy()
    expect(document.activeElement).toBe(input)
    expect(keys()).toEqual([LABELS.discard])

    press(LABELS.discard)
    await flush()

    expect(input.value).toBe('Nave 1')
    expect(screen.queryByText(error)).toBeNull()
  })
})
