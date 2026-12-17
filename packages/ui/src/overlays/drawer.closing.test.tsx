import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../actions/button'
import { Drawer } from './drawer'

afterEach(() => {
  vi.restoreAllMocks()
})

const TITLE = 'Ficha de la unidad'
const LABELS = {
  close: 'Cerrar',
  discard: {
    title: '¿Descartar los cambios?',
    description: 'Lo que has escrito se perderá.',
    keep: 'Seguir editando',
    confirm: 'Descartar',
  },
}

// The browser turns Esc into the dialog's cancel event; jsdom does not.
const pressEsc = (dialog: HTMLElement) =>
  fireEvent(dialog, new Event('cancel', { cancelable: true }))

function renderDrawer(
  props: Partial<Parameters<typeof Drawer>[0]> = {},
  onClose: () => void = vi.fn(),
) {
  render(
    <Drawer
      open
      title={TITLE}
      onClose={onClose}
      labels={LABELS}
      footer={
        <Button variant="secondary" data-drawer-close>
          Cancelar
        </Button>
      }
      {...props}
    >
      <label>
        Nombre
        <input defaultValue="Nave 1" />
      </label>
    </Drawer>,
  )

  return { onClose, drawer: () => screen.getByRole('dialog', { name: TITLE }) }
}

const question = () => screen.queryByRole('alertdialog', { name: LABELS.discard.title })

describe('Drawer, closing', () => {
  it.each([
    ['the close button', () => screen.getByRole('button', { name: 'Cerrar' })],
    [
      'a footer button with data-drawer-close',
      () => screen.getByRole('button', { name: 'Cancelar' }),
    ],
  ])(
    '@id:companies-369-3 E3 %s closes a clean drawer at once, with no question',
    async (_name, press) => {
      const { onClose } = renderDrawer()

      fireEvent.click(press())

      expect(onClose).toHaveBeenCalledOnce()
      expect(question()).toBeNull()
    },
  )

  it('@id:companies-369-3 E3 Esc closes a clean drawer at once and stops the browser from closing it by itself', async () => {
    const { onClose, drawer } = renderDrawer()

    const notPrevented = pressEsc(drawer())

    expect(notPrevented).toBe(false)
    expect(onClose).toHaveBeenCalledOnce()
    expect(question()).toBeNull()
  })

  it.each([
    ['the close button', () => screen.getByRole('button', { name: 'Cerrar' })],
    [
      'a footer button with data-drawer-close',
      () => screen.getByRole('button', { name: 'Cancelar' }),
    ],
  ])(
    '@id:companies-369-3 E3 %s of a dirty drawer asks «¿Descartar los cambios?» first',
    async (_name, press) => {
      const { onClose } = renderDrawer({ dirty: true })

      fireEvent.click(press())

      const ask = await screen.findByRole('alertdialog', { name: LABELS.discard.title })
      expect(within(ask).getByText(LABELS.discard.description)).toBeTruthy()
      expect(within(ask).getByRole('button', { name: 'Seguir editando' })).toBeTruthy()
      expect(within(ask).getByRole('button', { name: 'Descartar' })).toBeTruthy()
      expect(onClose).not.toHaveBeenCalled()
    },
  )

  it('@id:companies-369-3 E3 Esc on a dirty drawer asks first', async () => {
    const { onClose, drawer } = renderDrawer({ dirty: true })

    const notPrevented = pressEsc(drawer())

    expect(notPrevented).toBe(false)
    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('@id:companies-369-3 E3 a drawer closed while asking does not ask again when it opens', async () => {
    const drawer = (open: boolean) => (
      <Drawer open={open} title={TITLE} onClose={vi.fn()} labels={LABELS} dirty>
        <p>Cuerpo</p>
      </Drawer>
    )
    const { rerender } = render(drawer(true))
    pressEsc(screen.getByRole('dialog', { name: TITLE }))
    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()

    // The browser's Back closes it from the URL, past the question.
    rerender(drawer(false))
    rerender(drawer(true))

    expect(screen.getByRole('dialog', { name: TITLE })).toBeTruthy()
    expect(question()).toBeNull()
  })

  it('@id:companies-369-3 E3 a drawer that stops being dirty while asking does not ask again when it changes', async () => {
    const drawer = (dirty: boolean) => (
      <Drawer open title={TITLE} onClose={vi.fn()} labels={LABELS} dirty={dirty}>
        <p>Cuerpo</p>
      </Drawer>
    )
    const { rerender } = render(drawer(true))
    pressEsc(screen.getByRole('dialog', { name: TITLE }))
    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()

    rerender(drawer(false))
    rerender(drawer(true))

    expect(question()).toBeNull()
  })

  it('@id:companies-369-1 E1 a dialog already open is not opened again', () => {
    const showModal = vi
      .spyOn(HTMLDialogElement.prototype, 'showModal')
      .mockImplementation(function (this: HTMLDialogElement) {
        if (this.open) throw new DOMException('already open', 'InvalidStateError')
        this.setAttribute('open', '')
      })

    // StrictMode runs the effect twice on a dialog that stays mounted.
    expect(() =>
      render(
        <StrictMode>
          <Drawer open title={TITLE} onClose={vi.fn()} labels={LABELS}>
            <p>Cuerpo</p>
          </Drawer>
        </StrictMode>,
      ),
    ).not.toThrow()
    expect(showModal).toHaveBeenCalledOnce()
  })

  it('@id:companies-369-3 E3 «Seguir editando» keeps the drawer open with what was written', async () => {
    const { onClose, drawer } = renderDrawer({ dirty: true })
    fireEvent.change(within(drawer()).getByLabelText('Nombre'), { target: { value: 'Nave 2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    const ask = await screen.findByRole('alertdialog', { name: LABELS.discard.title })

    fireEvent.click(within(ask).getByRole('button', { name: 'Seguir editando' }))

    await waitFor(() => expect(question()).toBeNull())
    expect(onClose).not.toHaveBeenCalled()
    expect((within(drawer()).getByLabelText('Nombre') as HTMLInputElement).value).toBe('Nave 2')
  })

  it('@id:companies-369-3 E3 «Descartar» calls onClose, once', async () => {
    const { onClose } = renderDrawer({ dirty: true })
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    const ask = await screen.findByRole('alertdialog', { name: LABELS.discard.title })

    fireEvent.click(within(ask).getByRole('button', { name: 'Descartar' }))

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('@id:companies-369-3 E3 Esc on the question is «Seguir editando»: the question goes, the drawer stays', async () => {
    const { onClose, drawer } = renderDrawer({ dirty: true })
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    const ask = await screen.findByRole('alertdialog', { name: LABELS.discard.title })

    pressEsc(ask)

    await waitFor(() => expect(question()).toBeNull())
    expect(onClose).not.toHaveBeenCalled()
    expect(drawer()).toBeTruthy()
  })

  it('@id:companies-369-3 E3 a click outside the question is «Seguir editando» too: it has no fields', async () => {
    const { onClose, drawer } = renderDrawer({ dirty: true })
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    const ask = await screen.findByRole('alertdialog', { name: LABELS.discard.title })

    fireEvent.click(ask)

    await waitFor(() => expect(question()).toBeNull())
    expect(onClose).not.toHaveBeenCalled()
    expect(drawer()).toBeTruthy()
  })

  it('@id:companies-369-3 E3 the drawer turns clean again: it closes with no question', async () => {
    function Owner() {
      const [dirty, setDirty] = useState(true)
      return (
        <Drawer open title={TITLE} onClose={onClose} dirty={dirty} labels={LABELS}>
          <Button onClick={() => setDirty(false)}>Guardar</Button>
        </Drawer>
      )
    }
    const onClose = vi.fn()
    render(<Owner />)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(question()).toBeNull()
  })
})
