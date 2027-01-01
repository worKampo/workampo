import { act, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AutoField } from '../auto-field/auto-field'
import type { AutoFieldHandle, AutoFieldResult } from '../auto-field/auto-field.types'

// Ticket 548: someone else changed the datum while it was being edited. The field keeps what was typed and waits, with
// its notice, for the person to choose.

const LABELS = {
  edit: 'Editar nombre',
  hint: 'Enter guarda, Esc deja lo que había',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar cambios',
  keepMine: 'Guardar lo mío',
  keepTheirs: 'Dejar lo suyo',
}
const NOTICE = 'Alguien ha puesto «Norte 2» mientras editabas.'
const CONFLICT: AutoFieldResult = { status: 'conflict', theirs: 'Norte 2', notice: NOTICE }

type Save = (value: string) => Promise<AutoFieldResult> | AutoFieldResult

const flush = () => act(async () => {})

function setup(onSave: Save) {
  const handle = createRef<AutoFieldHandle>()
  const field = (value: string) => (
    <AutoField handle={handle} label="Nombre" value={value} onSave={onSave} labels={LABELS} />
  )
  const view = render(field('Norte'))
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })

  return {
    input,
    handle,
    pass: (value: string) => view.rerender(field(value)),
    type: (value: string) => {
      input.focus()
      fireEvent.change(input, { target: { value } })
    },
    key: async (key: string) => {
      fireEvent.keyDown(input, { key })
      await flush()
    },
    leave: async () => {
      act(() => input.blur())
      await flush()
    },
  }
}

// Refused the first time, saved after.
const refusedOnce = () =>
  vi.fn<Save>(() => ({ status: 'saved' })).mockImplementationOnce(() => CONFLICT)

async function inConflict(onSave: Save = refusedOnce()) {
  const field = setup(onSave)
  field.type('Finca Norte')
  await field.key('Enter')

  return { ...field, onSave }
}

const button = (name: string) => screen.getByRole('button', { name })

describe('AutoField changed by someone else meanwhile', () => {
  it('@id:companies-548-2 keeps what was typed and says it, announced and tied to the field', async () => {
    const { input } = await inConflict()

    expect(input.value).toBe('Finca Norte')
    const notice = screen.getByText(NOTICE)
    expect(notice.closest('[aria-live="polite"]')).toBeTruthy()
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(notice.id)
    expect(input.getAttribute('aria-invalid')).toBeNull()
  })

  it('@id:companies-548-3 Enter again saves mine, and the notice goes', async () => {
    const { input, key, onSave, handle } = await inConflict()
    expect(handle.current?.editedFrom()).toBe('Norte 2')

    await key('Enter')

    expect(onSave).toHaveBeenCalledTimes(2)
    expect(onSave).toHaveBeenLastCalledWith('Finca Norte')
    expect(input.value).toBe('Finca Norte')
    expect(screen.queryByText(NOTICE)).toBeNull()
    expect(screen.getByRole('status', { name: 'Guardado' })).toBeTruthy()
  })

  it('@id:companies-548-4 Esc leaves theirs and saves nothing', async () => {
    const { input, key, onSave } = await inConflict()

    await key('Escape')

    expect(input.value).toBe('Norte 2')
    expect(screen.queryByText(NOTICE)).toBeNull()
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('@id:companies-548-4 leaving the field saves nothing: the notice and its two buttons stay', async () => {
    const { input, type, leave, onSave } = await inConflict()
    type('Finca Norte 3')

    await leave()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('Finca Norte 3')
    expect(screen.getByText(NOTICE)).toBeTruthy()
    fireEvent.click(button('Guardar lo mío'))
    await flush()
    expect(onSave).toHaveBeenLastCalledWith('Finca Norte 3')
  })

  it('@id:companies-548-4 ✕ out of the field leaves theirs', async () => {
    const { input, leave } = await inConflict()
    await leave()

    fireEvent.click(button('Dejar lo suyo'))

    expect(input.value).toBe('Norte 2')
  })

  it('@id:companies-548-2 what was typed while it was being saved waits too, also out of the field', async () => {
    let answer: (result: AutoFieldResult) => void = () => {}
    const onSave = vi.fn<Save>(() => new Promise((resolve) => (answer = resolve)))
    const { input, type, key, leave } = setup(onSave)
    type('Finca')
    await key('Enter')
    type('Finca Norte')
    await leave()

    await act(async () => answer(CONFLICT))

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('Finca Norte')
    expect(screen.getByText(NOTICE)).toBeTruthy()
  })

  it('@id:companies-548-1 what it held when the edit began is no change, also once someone else changed it', async () => {
    const onSave = vi.fn<Save>(() => ({ status: 'saved' }))
    const { input, type, pass, leave, handle } = setup(onSave)
    type('Norte 1')
    pass('Norte 2')
    expect(handle.current?.editedFrom()).toBe('Norte')
    type('Norte')

    await leave()

    expect(onSave).not.toHaveBeenCalled()
    expect(input.value).toBe('Norte 2')
  })

  it('@id:companies-548-2 a value refused after the notice shows the frame of the error, not the amber one', async () => {
    const onSave = vi
      .fn<Save>(() => ({ status: 'invalid', error: 'Escribe un nombre' }))
      .mockImplementationOnce(() => CONFLICT)
    const { input, type, key } = await inConflict(onSave)
    expect(input.className).toContain('border-warn-text!')
    type('')

    await key('Enter')

    expect(screen.getByText('Escribe un nombre')).toBeTruthy()
    expect(input.className).not.toContain('border-warn-text!')
  })

  it('@id:companies-548-2 Esc while it is being saved does not lose where that edit began', async () => {
    let answer: (result: AutoFieldResult) => void = () => {}
    const onSave = vi.fn<Save>(() => new Promise((resolve) => (answer = resolve)))
    const { type, key, pass, handle } = setup(onSave)
    type('Finca')
    await key('Enter')
    pass('Norte 2')

    await key('Escape')
    expect(handle.current?.editedFrom()).toBe('Norte')
    type('Otra')
    expect(handle.current?.editedFrom()).toBe('Norte')

    await act(async () => answer({ status: 'failed' }))
    expect(handle.current?.editedFrom()).toBe('Norte 2')
  })

  it('@id:companies-548-5 a save that waits for an undo begins at what the undo leaves, also after Esc', async () => {
    const onSave = vi
      .fn<Save>(() => new Promise(() => {}))
      .mockImplementationOnce(() => ({ status: 'saved' }))
    const { type, key, pass, handle } = setup(onSave)
    type('Norte 1')
    await key('Enter')
    pass('Norte 1')
    type('Norte 3')
    await key('Enter')
    await key('Escape')

    act(() => handle.current?.putBack())

    expect(handle.current?.editedFrom()).toBe('Norte')
  })

  it('@id:companies-548-5 a save of one’s own is where the next edit begins', async () => {
    const { type, key, handle } = setup(vi.fn<Save>(() => ({ status: 'saved' })))
    type('Norte 2')
    await key('Enter')

    type('Norte 3')

    expect(handle.current?.editedFrom()).toBe('Norte 2')
  })

  it('@id:companies-548-5 an edit under way when the save before is undone begins at what the undo leaves', async () => {
    const { input, type, key, pass, handle } = setup(vi.fn<Save>(() => ({ status: 'saved' })))
    type('Norte 1')
    await key('Enter')
    pass('Norte 1')
    type('Norte 3')

    // The screen may pass what the undo left a moment after.
    act(() => handle.current?.putBack())
    expect(handle.current?.editedFrom()).toBe('Norte')
    pass('Norte')
    pass('Norte 2')

    expect(handle.current?.editedFrom()).toBe('Norte')
    expect(input.value).toBe('Norte 3')
  })

  it('@id:companies-548-5 an edit begun on what someone else put after the undo keeps where it began', async () => {
    const { type, key, pass, handle } = setup(vi.fn<Save>(() => ({ status: 'saved' })))
    type('Norte 1')
    await key('Enter')
    pass('Norte 1')
    pass('Norte 2')
    type('Norte 3')

    act(() => handle.current?.putBack())

    expect(handle.current?.editedFrom()).toBe('Norte 2')
  })
})
