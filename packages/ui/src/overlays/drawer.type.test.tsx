import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../actions/button'
import type { PlannedDrawerProps } from './test-support/planned.test-support'
import { loadDrawer, loadUseEditSurface } from './test-support/planned.test-support'

afterEach(() => {
  vi.restoreAllMocks()
})

const TITLE = 'Ficha de Aisha Ñandú 北京'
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
  text: 'Cambios sin guardar',
  discard: 'Descartar',
  save: 'Guardar cambios',
  saving: 'Guardando…',
}

// The browser turns Esc into the dialog's cancel event; jsdom does not.
const pressEsc = (dialog: HTMLElement) =>
  fireEvent(dialog, new Event('cancel', { cancelable: true }))

async function renderDrawer(props: Partial<PlannedDrawerProps> = {}) {
  const Drawer = await loadDrawer()
  const useEditSurface = await loadUseEditSurface()
  const onClose = vi.fn()
  const onSave = vi.fn()
  const onDiscard = vi.fn()

  function Probe() {
    const surface = useEditSurface()

    return <output data-testid="surface">{surface ? JSON.stringify(surface) : 'none'}</output>
  }

  render(
    <Drawer open title={TITLE} onClose={onClose} labels={LABELS} {...props}>
      <Probe />
      <label>
        Nombre
        <input defaultValue="Nave 1" />
      </label>
      <Button variant="secondary">Quitar</Button>
    </Drawer>,
  )

  const dialog = await screen.findByRole('dialog', { name: TITLE })
  const surface = () => JSON.parse(screen.getByTestId('surface').textContent ?? '')

  return { dialog, onClose, onSave, onDiscard, surface }
}

const bar = (onSave: () => void, onDiscard: () => void) => ({
  onSave,
  onDiscard,
  busy: false,
  labels: BAR_LABELS,
})

const question = () => screen.queryByRole('alertdialog', { name: LABELS.discard.title })

describe('Drawer, its type (ticket 453)', () => {
  it('E1 of ticket 453 a record opens with the focus on its title, never on a field or a control', async () => {
    const { dialog, surface } = await renderDrawer({ type: 'record' })

    const title = within(dialog).getByRole('heading', { level: 2, name: TITLE })

    expect(title.getAttribute('tabindex')).toBe('-1')
    await waitFor(() => expect(document.activeElement).toBe(title))
    expect(surface()).toEqual({ type: 'record', readOnly: false })
  })

  it('E2 of ticket 453 a form, the default, opens on its first field and is a form surface', async () => {
    const { dialog, surface } = await renderDrawer()

    await waitFor(() =>
      expect(document.activeElement).toBe(within(dialog).getByLabelText('Nombre')),
    )
    expect(surface()).toEqual({ type: 'form', readOnly: false })
  })

  it('E2 of ticket 453 an explicit form edits with the caret at the end and nothing selected', async () => {
    const { dialog, surface } = await renderDrawer({ type: 'form' })
    const input = within(dialog).getByLabelText<HTMLInputElement>('Nombre')

    await waitFor(() => expect(document.activeElement).toBe(input))
    expect(input.selectionStart).toBe(input.value.length)
    expect(input.selectionEnd).toBe(input.value.length)
    expect(surface().type).toBe('form')
  })

  it('E7 a dirty record with a save bar shows it docked as its foot', async () => {
    const { dialog, onSave, onDiscard } = await renderDrawer({
      type: 'record',
      dirty: true,
      saveBar: bar(vi.fn(), vi.fn()),
    })

    const region = within(dialog).getByRole('region', { name: BAR_LABELS.text })

    expect(region.textContent).toContain(BAR_LABELS.text)
    expect(within(region).getByRole('button', { name: BAR_LABELS.discard })).toBeTruthy()
    expect(within(region).getByRole('button', { name: BAR_LABELS.save })).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
    expect(onDiscard).not.toHaveBeenCalled()
  })

  it('E7 Guardar cambios calls onSave and the record stays open', async () => {
    const onSave = vi.fn()
    const onClose = vi.fn()
    const Drawer = await loadDrawer()
    render(
      <Drawer
        open
        type="record"
        dirty
        title={TITLE}
        onClose={onClose}
        labels={LABELS}
        saveBar={bar(onSave, vi.fn())}
      >
        <input aria-label="Nombre" />
      </Drawer>,
    )

    fireEvent.click(await screen.findByRole('button', { name: BAR_LABELS.save }))

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: TITLE })).toBeTruthy()
    expect(question()).toBeNull()
  })

  it('E7 Descartar calls the bar onDiscard and does not close the record', async () => {
    const onDiscard = vi.fn()
    const onClose = vi.fn()
    const Drawer = await loadDrawer()
    render(
      <Drawer
        open
        type="record"
        dirty
        title={TITLE}
        onClose={onClose}
        labels={LABELS}
        saveBar={bar(vi.fn(), onDiscard)}
      >
        <input aria-label="Nombre" />
      </Drawer>,
    )

    fireEvent.click(await screen.findByRole('button', { name: BAR_LABELS.discard }))

    expect(onDiscard).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('E7 a busy bar reads Guardando… and a second click does not save again', async () => {
    const onSave = vi.fn()
    const { dialog } = await renderDrawer({
      type: 'record',
      dirty: true,
      saveBar: { ...bar(onSave, vi.fn()), busy: true },
    })

    const save = within(dialog).getByRole('button', { name: BAR_LABELS.saving })

    expect(save.getAttribute('aria-busy')).toBe('true')
    fireEvent.click(save)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('E7 a clean record has no bar', async () => {
    const { dialog, surface } = await renderDrawer({
      type: 'record',
      dirty: false,
      saveBar: bar(vi.fn(), vi.fn()),
    })

    expect(surface().type).toBe('record')
    expect(within(dialog).queryByRole('region', { name: BAR_LABELS.text })).toBeNull()
  })

  it('a form keeps its footer: no bar even when dirty and given one', async () => {
    const { dialog } = await renderDrawer({
      type: 'form',
      dirty: true,
      saveBar: bar(vi.fn(), vi.fn()),
      footer: <button type="button">Pie</button>,
    })

    expect(within(dialog).queryByRole('region', { name: BAR_LABELS.text })).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Pie' })).toBeTruthy()
  })

  it('E9 a read-only record has no bar even when dirty, and tells its surface', async () => {
    const { dialog, surface } = await renderDrawer({
      type: 'record',
      readOnly: true,
      dirty: true,
      saveBar: bar(vi.fn(), vi.fn()),
    })

    expect(surface()).toEqual({ type: 'record', readOnly: true })
    expect(within(dialog).queryByRole('region', { name: BAR_LABELS.text })).toBeNull()
  })

  it('E8 of ticket 453 closing a dirty record with Cerrar asks «¿Descartar los cambios?»', async () => {
    const { dialog, onClose, surface } = await renderDrawer({
      type: 'record',
      dirty: true,
      saveBar: bar(vi.fn(), vi.fn()),
    })

    expect(surface().type).toBe('record')
    fireEvent.click(within(dialog).getByRole('button', { name: LABELS.close }))

    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('E8 of ticket 453 Esc on a dirty record asks too', async () => {
    const { dialog, onClose, surface } = await renderDrawer({
      type: 'record',
      dirty: true,
      saveBar: bar(vi.fn(), vi.fn()),
    })

    expect(surface().type).toBe('record')
    pressEsc(dialog)

    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('a clean record closes at once with Cerrar', async () => {
    const { dialog, onClose, surface } = await renderDrawer({ type: 'record' })

    expect(surface().type).toBe('record')
    fireEvent.click(within(dialog).getByRole('button', { name: LABELS.close }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(question()).toBeNull()
  })
})
