import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../../actions/button/button'
import { AutoField, Field, Form, Input } from '../../forms/forms'
import { Drawer } from './drawer'

afterEach(() => {
  vi.restoreAllMocks()
})

const TITLE = 'Ficha del animal'
const LABELS = {
  close: 'Cerrar',
  discard: {
    title: '¿Descartar los cambios?',
    description: 'Lo que has escrito se perderá.',
    keep: 'Seguir editando',
    confirm: 'Descartar',
  },
}
const BAR_LABELS = {
  text: 'Animal sin dar de alta',
  cancel: 'Cancelar',
  save: 'Dar de alta',
  saving: 'Guardando…',
}
const FIELD_LABELS = {
  edit: 'Editar',
  hint: 'Enter guarda, Esc cancela',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar cambios',
}

const question = () => screen.queryByRole('alertdialog', { name: LABELS.discard.title })
const flush = () => act(async () => {})

describe('Drawer, saving and asking (ticket 542)', () => {
  it('E9 of ticket 542 the docked save button submits the form of the body, so Form focuses the invalid field', async () => {
    const submitted = vi.fn()
    render(
      <Drawer
        open
        title={TITLE}
        onClose={vi.fn()}
        dirty
        labels={LABELS}
        saveBar={{ form: 'alta', labels: BAR_LABELS }}
      >
        <Form id="alta" aria-label="Alta" focusFirstField={false} onSubmit={submitted}>
          <Field label="Crotal">{(control) => <Input {...control} />}</Field>
          <Field label="Nacimiento" error="Falta la fecha">
            {(control) => <Input {...control} />}
          </Field>
        </Form>
      </Drawer>,
    )

    const save = screen.getByRole('button', { name: 'Dar de alta' })

    expect(save.getAttribute('type')).toBe('submit')
    expect(save.getAttribute('form')).toBe('alta')
    fireEvent.click(save)

    expect(submitted).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Nacimiento' })),
    )
  })

  it('E7 of ticket 542 the caller footer goes while the form drawer is editable, and stays when it is read-only', () => {
    const footer = <Button variant="secondary">Pie del llamador</Button>
    const { rerender } = render(
      <Drawer
        open
        title={TITLE}
        onClose={vi.fn()}
        labels={LABELS}
        saveBar={{ onSave: vi.fn(), labels: BAR_LABELS }}
        footer={footer}
      >
        <p>cuerpo</p>
      </Drawer>,
    )

    expect(screen.queryByRole('button', { name: 'Pie del llamador' })).toBeNull()

    rerender(
      <Drawer
        open
        readOnly
        title={TITLE}
        onClose={vi.fn()}
        labels={LABELS}
        saveBar={{ onSave: vi.fn(), labels: BAR_LABELS }}
        footer={footer}
      >
        <p>cuerpo</p>
      </Drawer>,
    )

    expect(screen.getByRole('button', { name: 'Pie del llamador' })).toBeTruthy()
  })

  const renderRecord = () => {
    const onClose = vi.fn()
    const onSave = vi.fn(() => ({ status: 'saved' as const }))
    render(
      <Drawer open type="record" title={TITLE} onClose={onClose} labels={LABELS}>
        <AutoField label="Nombre" value="Lola" onSave={onSave} labels={FIELD_LABELS} />
      </Drawer>,
    )

    return { onClose, onSave, input: screen.getByRole('textbox', { name: 'Nombre' }) }
  }

  it('E5 of ticket 542 closing a record with a text typed and not saved asks, with no dirty wired by the screen', async () => {
    const { onClose, onSave, input } = renderRecord()

    input.focus()
    fireEvent.change(input, { target: { value: 'Lola 2' } })
    const close = screen.getByRole('button', { name: 'Cerrar' })

    // The press keeps the focus in the field: leaving it would save the text before the question.
    expect(fireEvent.mouseDown(close)).toBe(false)
    fireEvent.click(close)
    await flush()

    expect(question()).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()

    fireEvent.click(within(question() as HTMLElement).getByRole('button', { name: 'Descartar' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('E5 of ticket 542 closing a record with nothing typed closes at once and the press is not held', async () => {
    const { onClose } = renderRecord()
    const close = screen.getByRole('button', { name: 'Cerrar' })

    expect(fireEvent.mouseDown(close)).toBe(true)
    fireEvent.click(close)

    expect(question()).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('E5 of ticket 542 a text that was saved is no longer pending: closing does not ask', async () => {
    const { onClose, input } = renderRecord()

    input.focus()
    fireEvent.change(input, { target: { value: 'Lola 2' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await flush()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))

    expect(question()).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('E5 of ticket 542 docked, with no dialog around the field, the question still keeps the text and asks', async () => {
    const onClose = vi.fn()
    const onSave = vi.fn(() => ({ status: 'saved' as const }))
    render(
      <Drawer open mode="docked" type="record" title={TITLE} onClose={onClose} labels={LABELS}>
        <AutoField label="Nombre" value="Lola" onSave={onSave} labels={FIELD_LABELS} />
      </Drawer>,
    )
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })

    input.focus()
    fireEvent.change(input, { target: { value: 'Lola 2' } })
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Cerrar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    await flush()

    expect(question()).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()

    fireEvent.click(
      within(question() as HTMLElement).getByRole('button', { name: 'Seguir editando' }),
    )
    await flush()

    expect(question()).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()
    expect(input.value).toBe('Lola 2')

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    await flush()
    fireEvent.click(within(question() as HTMLElement).getByRole('button', { name: 'Descartar' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it.each(['saved', 'failed'] as const)(
    'E5 of ticket 542 a save in flight that answers %s keeps the question until the person answers',
    async (status) => {
      let release: () => void = () => {}
      const onClose = vi.fn()
      const onSave = vi.fn(
        () =>
          new Promise<{ status: 'saved' | 'failed' }>((resolve) => {
            release = () => resolve({ status })
          }),
      )
      render(
        <Drawer open type="record" title={TITLE} onClose={onClose} labels={LABELS}>
          <AutoField label="Nombre" value="Lola" onSave={onSave} labels={FIELD_LABELS} />
        </Drawer>,
      )
      const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })

      input.focus()
      fireEvent.change(input, { target: { value: 'Lola 2' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      await flush()
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
      await flush()

      expect(question()).toBeTruthy()

      await act(async () => release())
      await flush()

      expect(question()).toBeTruthy()
      expect(onClose).not.toHaveBeenCalled()

      fireEvent.click(
        within(question() as HTMLElement).getByRole('button', { name: 'Seguir editando' }),
      )
      await flush()
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
      await flush()

      expect(question()).toBeNull()
      expect(onClose).toHaveBeenCalledTimes(1)
    },
  )

  it('E5 of ticket 542 «Seguir editando» gives the focus back to «Cerrar» when the press did not come from a field', async () => {
    const onSave = vi.fn(() => ({ status: 'invalid' as const, error: 'No vale' }))
    render(
      <Drawer open type="record" title={TITLE} onClose={vi.fn()} labels={LABELS}>
        <AutoField label="Nombre" value="Lola" onSave={onSave} labels={FIELD_LABELS} />
      </Drawer>,
    )
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })
    // The button may be swapped once when the tooltip finishes loading: always the current one.
    const close = () => screen.getByRole('button', { name: 'Cerrar' })

    // A refused text stays typed; the person went to «Cerrar» (the focus is on it) and presses it.
    input.focus()
    fireEvent.change(input, { target: { value: 'Lola 2' } })
    close().focus()
    await flush()
    close().focus()

    expect(fireEvent.mouseDown(close())).toBe(true)
    fireEvent.click(close())
    await flush()
    fireEvent.click(
      within(question() as HTMLElement).getByRole('button', { name: 'Seguir editando' }),
    )
    await waitFor(() => expect(document.activeElement).toBe(close()))
  })
  it('a save answered after «Descartar» closed the drawer does not save the text typed meanwhile', async () => {
    let finish: (result: { status: 'saved' }) => void = () => {}
    const onSave = vi
      .fn<(value: string) => Promise<{ status: 'saved' }>>()
      .mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
      .mockResolvedValue({ status: 'saved' })
    function Host() {
      const [open, setOpen] = useState(true)

      return (
        <Drawer
          open={open}
          type="record"
          title={TITLE}
          onClose={() => setOpen(false)}
          labels={LABELS}
        >
          <AutoField label="Nombre" value="Lola" onSave={onSave} labels={FIELD_LABELS} />
        </Drawer>
      )
    }
    render(<Host />)
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })

    input.focus()
    fireEvent.change(input, { target: { value: 'Lola 2' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.change(input, { target: { value: 'Lola 3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    await flush()
    fireEvent.click(within(question() as HTMLElement).getByRole('button', { name: 'Descartar' }))
    await flush()
    await act(async () => finish({ status: 'saved' }))
    await flush()

    expect(screen.queryByRole('textbox', { name: 'Nombre' })).toBeNull()
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('Lola 2')
  })
})
