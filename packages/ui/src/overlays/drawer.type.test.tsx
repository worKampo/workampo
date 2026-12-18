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

const BAR = {
  onSave: vi.fn(),
  labels: {
    text: 'Animal nuevo sin dar de alta',
    cancel: 'Cancelar',
    save: 'Dar de alta',
    saving: 'Guardando…',
  },
}

// The browser turns Esc into the dialog's cancel event; jsdom does not.
const pressEsc = (dialog: HTMLElement) =>
  fireEvent(dialog, new Event('cancel', { cancelable: true }))

async function renderDrawer(props: Partial<PlannedDrawerProps> = {}) {
  const Drawer = await loadDrawer()
  const useEditSurface = await loadUseEditSurface()
  const onClose = vi.fn()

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

  return { dialog, onClose, surface }
}

const question = () => screen.queryByRole('alertdialog', { name: LABELS.discard.title })

describe('Drawer, its type (tickets 453 and 542)', () => {
  it('E1 of ticket 453 a record opens with the focus on its title, never on a field or a control', async () => {
    const { dialog, surface } = await renderDrawer({ type: 'record' })

    const title = within(dialog).getByRole('heading', {
      level: 2,
      name: TITLE,
    })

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

  it.fails('E1 of ticket 542 a dirty record shows no bar in its foot, even when it is given a saveBar', async () => {
    const { dialog } = await renderDrawer({ type: 'record', dirty: true, saveBar: BAR })

    expect(within(dialog).queryByRole('region', { name: BAR.labels.text })).toBeNull()
    expect(within(dialog).queryByRole('button', { name: BAR.labels.save })).toBeNull()
  })

  it('E1 of ticket 542 a form with a footer and no saveBar keeps its footer and shows no bar', async () => {
    const { dialog } = await renderDrawer({
      type: 'form',
      dirty: true,
      footer: <button type="button">Pie</button>,
    })

    expect(within(dialog).queryByRole('region')).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Pie' })).toBeTruthy()
  })

  it('E9 of ticket 542 a form with a saveBar opens clean with no foot and no bar', async () => {
    const { dialog } = await renderDrawer({ type: 'form', saveBar: BAR })

    expect(within(dialog).queryByRole('region')).toBeNull()
    expect(dialog.querySelector('[data-drawer-foot]')).toBeNull()
  })

  it.fails('E9 of ticket 542 with the first change its foot is the docked bar with Cancelar and «Dar de alta»', async () => {
    const { dialog } = await renderDrawer({ type: 'form', dirty: true, saveBar: BAR })

    const foot = dialog.querySelector<HTMLElement>('[data-drawer-foot]')
    const region = within(dialog).getByRole('region', { name: BAR.labels.text })

    expect(foot?.contains(region)).toBe(true)
    expect(
      within(region)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Cancelar', 'Dar de alta'])
    expect(region.textContent).not.toContain(BAR.labels.text)
  })

  it.fails('E9 of ticket 542 «Dar de alta» calls onSave, and busy it reads Guardando… and ignores a press', async () => {
    const onSave = vi.fn()
    const { dialog } = await renderDrawer({
      type: 'form',
      dirty: true,
      saveBar: { ...BAR, onSave, busy: true },
    })

    expect(within(dialog).queryByRole('button', { name: 'Dar de alta' })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: BAR.labels.saving }))
    expect(onSave).not.toHaveBeenCalled()
  })

  it.fails('E9 of ticket 542 the bar «Cancelar» asks «¿Descartar los cambios?» and does not close directly', async () => {
    const { dialog, onClose } = await renderDrawer({ type: 'form', dirty: true, saveBar: BAR })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))

    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it.fails('E9 of ticket 542 discarding that question closes the drawer, and «Seguir editando» keeps it open', async () => {
    const { dialog, onClose } = await renderDrawer({ type: 'form', dirty: true, saveBar: BAR })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    const asking = await screen.findByRole('alertdialog', { name: LABELS.discard.title })

    fireEvent.click(within(asking).getByRole('button', { name: LABELS.discard.keep }))
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(
      within(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).getByRole(
        'button',
        { name: LABELS.discard.confirm },
      ),
    )
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('E9 of ticket 542 a read-only form shows no bar, even dirty', async () => {
    const { dialog } = await renderDrawer({
      type: 'form',
      readOnly: true,
      dirty: true,
      saveBar: BAR,
    })

    expect(within(dialog).queryByRole('region', { name: BAR.labels.text })).toBeNull()
  })

  it('E9 a read-only record tells its surface', async () => {
    const { surface } = await renderDrawer({
      type: 'record',
      readOnly: true,
      dirty: true,
    })

    expect(surface()).toEqual({ type: 'record', readOnly: true })
  })

  it('E5 of ticket 542 closing a dirty record with Cerrar asks «¿Descartar los cambios?»', async () => {
    const { dialog, onClose, surface } = await renderDrawer({
      type: 'record',
      dirty: true,
    })

    expect(surface().type).toBe('record')
    fireEvent.click(within(dialog).getByRole('button', { name: LABELS.close }))

    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('E5 of ticket 542 Esc on a dirty record asks too', async () => {
    const { dialog, onClose, surface } = await renderDrawer({
      type: 'record',
      dirty: true,
    })

    expect(surface().type).toBe('record')
    pressEsc(dialog)

    expect(await screen.findByRole('alertdialog', { name: LABELS.discard.title })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('E5 of ticket 542 a clean record closes at once with Cerrar, without asking', async () => {
    const { dialog, onClose, surface } = await renderDrawer({ type: 'record' })

    expect(surface().type).toBe('record')
    fireEvent.click(within(dialog).getByRole('button', { name: LABELS.close }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(question()).toBeNull()
  })
})
