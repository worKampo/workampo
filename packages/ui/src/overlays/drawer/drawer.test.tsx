import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../../actions/button/button'
import { AlertDialog } from '../alert-dialog/alert-dialog'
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
const HELP = {
  href: '/docs/ajustes/item',
  label: 'Ayuda sobre este panel (se abre en otra pestaña)',
  tooltip: 'Ayuda sobre este panel',
}
const COPY = { label: 'Copiar enlace', onCopy: vi.fn() }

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

describe('Drawer, modal', () => {
  it('E1 is a modal dialog named by its title, opened with showModal', async () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    const { drawer } = renderDrawer()

    const dialog = await screen.findByRole('dialog', { name: TITLE })

    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(showModal.mock.contexts[0]).toBe(dialog)
    expect(drawer()).toBe(dialog)
    expect(screen.getByRole('heading', { level: 2, name: TITLE })).toBeTruthy()
  })

  it('E1 a click on the dark backdrop leaves it open, clean or dirty', async () => {
    const { onClose, drawer } = renderDrawer()
    fireEvent.pointerDown(drawer())
    fireEvent.click(drawer())
    fireEvent.click(document.body)

    expect(onClose).not.toHaveBeenCalled()
    expect(drawer()).toBeTruthy()
    expect(question()).toBeNull()
  })

  it('E1 a click on the backdrop of a dirty drawer does not even ask', async () => {
    const { onClose, drawer } = renderDrawer({ dirty: true })

    fireEvent.click(drawer())

    expect(onClose).not.toHaveBeenCalled()
    expect(question()).toBeNull()
  })

  it('opened, the focus goes to the first field of its body, as the mockup', async () => {
    const { drawer } = renderDrawer()

    await waitFor(() =>
      expect(document.activeElement).toBe(within(drawer()).getByLabelText('Nombre')),
    )
  })

  it('opened, a field that is not rendered is skipped: the focus goes to the first one shown', async () => {
    render(
      <Drawer open title={TITLE} onClose={vi.fn()} labels={LABELS}>
        <div hidden>
          <input aria-label="Oculto" />
        </div>
        <input aria-label="Nombre" />
      </Drawer>,
    )

    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Nombre')))
  })

  it('with no field or control in its body, the focus goes to its footer, as the mockup', async () => {
    render(
      <Drawer
        open
        title={TITLE}
        onClose={vi.fn()}
        labels={LABELS}
        footer={<Button variant="secondary">Cancelar</Button>}
      >
        <p>Solo texto</p>
      </Drawer>,
    )

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' })),
    )
  })

  it('E1 closed, nothing renders and nothing opens', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    renderDrawer({ open: false })

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText(TITLE)).toBeNull()
    expect(showModal).not.toHaveBeenCalled()
  })

  it('E1 the meta goes under the title and the body and footer are inside', async () => {
    renderDrawer({ meta: <span>Activa desde 2026</span> })

    const dialog = await screen.findByRole('dialog', { name: TITLE })

    expect(within(dialog).getByText('Activa desde 2026')).toBeTruthy()
    expect(within(dialog).getByLabelText('Nombre')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeTruthy()
  })

  it('E1 the avatar goes in the head, before the title, outside the heading', async () => {
    renderDrawer({ avatar: <span data-testid="head-avatar">SN</span> })

    const dialog = await screen.findByRole('dialog', { name: TITLE })
    const avatar = within(dialog).getByTestId('head-avatar')
    const heading = within(dialog).getByRole('heading', { level: 2, name: TITLE })

    expect(heading.contains(avatar)).toBe(false)
    expect(avatar.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('E1 a long title in another script keeps its name, and the close button stays outside the heading', async () => {
    const title = 'Cooperativa Agrícola Ñandú 日本語のとても長い名前 — Sociedad Limitada '
      .repeat(4)
      .trim()
    renderDrawer({ title })

    const dialog = await screen.findByRole('dialog', { name: title })
    const heading = within(dialog).getByRole('heading', { level: 2, name: title })

    expect(heading.contains(within(dialog).getByRole('button', { name: 'Cerrar' }))).toBe(false)
  })
})

describe('Drawer, docked', () => {
  it('E1 is a region named by its title: no modal, no backdrop, no showModal', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    renderDrawer({ mode: 'docked' })

    const region = screen.getByRole('region', { name: TITLE })

    expect(region.getAttribute('aria-modal')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(showModal).not.toHaveBeenCalled()
  })

  it('E3 closes through the same guard: dirty asks first, clean closes at once', async () => {
    const dirty = vi.fn()
    renderDrawer({ mode: 'docked', dirty: true }, dirty)

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))

    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()
    expect(dirty).not.toHaveBeenCalled()
  })
})

describe('Drawer, layers', () => {
  // A dialog opened from inside the drawer, which Esc closes through its own cancel.
  function WithDialog({ onClose }: { onClose: () => void }) {
    const [asking, setAsking] = useState(true)
    return (
      <Drawer open title={TITLE} onClose={onClose} labels={LABELS}>
        <AlertDialog
          open={asking}
          title="¿Quitar a esta persona?"
          description="Dejará de ver la empresa."
          onCancel={() => setAsking(false)}
          actions={<Button onClick={() => setAsking(false)}>Quitar</Button>}
        />
      </Drawer>
    )
  }

  it('E2 Esc on a dialog over the drawer closes the dialog and leaves the drawer open', async () => {
    const onClose = vi.fn()
    render(<WithDialog onClose={onClose} />)
    const alert = await screen.findByRole('alertdialog', { name: '¿Quitar a esta persona?' })

    pressEsc(alert)

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: TITLE })).toBeTruthy()
  })

  it('E2 the close of a dialog over the drawer does not reopen the drawer', async () => {
    render(<WithDialog onClose={vi.fn()} />)
    const alert = await screen.findByRole('alertdialog')
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')

    fireEvent(alert, new Event('close'))

    expect(showModal.mock.contexts).not.toContain(screen.getByRole('dialog', { name: TITLE }))
  })

  it('E2 opened together with a dialog inside it, the drawer goes under it', async () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')

    render(<WithDialog onClose={vi.fn()} />)

    // A child's effect runs first, so the dialog inside opened before the drawer: it is opened again.
    const alert = await screen.findByRole('alertdialog')
    expect(showModal.mock.contexts.at(-1)).toBe(alert)
    expect(showModal.mock.contexts).toContain(screen.getByRole('dialog', { name: TITLE }))
  })

  it('E2 closed together by the browser, the drawer reopens under its dialog', async () => {
    render(<WithDialog onClose={vi.fn()} />)
    const alert = await screen.findByRole('alertdialog')
    const drawer = screen.getByRole('dialog', { name: TITLE })
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')

    // Chrome, on a repeated Esc with no user activation, closes a dialog opened without one together with
    // the one under it, with no cancel, and fires the top one's close first.
    alert.removeAttribute('open')
    drawer.removeAttribute('open')
    fireEvent(alert, new Event('close'))
    fireEvent(drawer, new Event('close'))

    expect(alert.hasAttribute('open')).toBe(true)
    expect(drawer.hasAttribute('open')).toBe(true)
    expect(showModal.mock.contexts.at(-1)).toBe(alert)
  })

  it("E2 the next Esc, with no dialog left, is the drawer's own", async () => {
    const onClose = vi.fn()
    render(<WithDialog onClose={onClose} />)
    pressEsc(await screen.findByRole('alertdialog'))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

    pressEsc(screen.getByRole('dialog', { name: TITLE }))

    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('Drawer, head tools', () => {
  it('@id:companies-369-5 @id:companies-369-6 E5 E6 the help «?» and the copy button come after the title, in the head, outside the heading', async () => {
    renderDrawer({ tools: { help: HELP, copy: COPY } })
    const dialog = await screen.findByRole('dialog', { name: TITLE })

    const heading = within(dialog).getByRole('heading', { level: 2, name: TITLE })
    const help = within(dialog).getByRole('link', { name: HELP.label })
    const copy = within(dialog).getByRole('button', { name: COPY.label })
    const after = (a: Node, b: Node) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING

    expect(help.getAttribute('href')).toBe('/docs/ajustes/item')
    expect(help.getAttribute('target')).toBe('_blank')
    expect(help.getAttribute('rel')).toBe('noopener')
    expect(after(heading, help)).toBeTruthy()
    expect(after(help, copy)).toBeTruthy()
    expect(heading.contains(help) || heading.contains(copy)).toBe(false)
  })

  it('@id:companies-369-5 E5 the copy button calls onCopy', async () => {
    const onCopy = vi.fn()
    renderDrawer({ tools: { copy: { label: COPY.label, onCopy } } })

    fireEvent.click(await screen.findByRole('button', { name: COPY.label }))

    expect(onCopy).toHaveBeenCalledOnce()
  })

  it('@id:companies-369-6 E6 without tools, or without one of them, that one is not drawn', async () => {
    const { unmount } = render(
      <Drawer open title={TITLE} onClose={vi.fn()} labels={LABELS}>
        x
      </Drawer>,
    )
    expect(screen.queryByRole('link', { name: HELP.label })).toBeNull()
    expect(screen.queryByRole('button', { name: COPY.label })).toBeNull()
    unmount()

    renderDrawer({ tools: { help: HELP } })
    expect(screen.getByRole('link', { name: HELP.label })).toBeTruthy()
    expect(screen.queryByRole('button', { name: COPY.label })).toBeNull()
  })
})
