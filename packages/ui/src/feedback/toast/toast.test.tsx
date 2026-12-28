import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, onTestFinished, vi } from 'vitest'
import { Toast } from './toast'

// jsdom keeps a popover closed (hidden) without the popover API, so the roles are asked with hidden.
const HIDDEN = { hidden: true }

it('E1 a success toast is a status with no close button', () => {
  render(
    <Toast tone="success" closeLabel="Cerrar aviso" onClose={() => {}}>
      Versión copiada
    </Toast>,
  )

  expect(screen.getByRole('status', HIDDEN).textContent).toBe('Versión copiada')
  expect(screen.queryByRole('button', HIDDEN)).toBeNull()
})

it('E2 an error toast is an alert with a close button', () => {
  const onClose = vi.fn()
  render(
    <Toast tone="error" closeLabel="Cerrar aviso" onClose={onClose}>
      No se ha podido copiar
    </Toast>,
  )

  expect(screen.getByRole('alert', HIDDEN).textContent).toBe('No se ha podido copiar')
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso', hidden: true }))
  expect(onClose).toHaveBeenCalledOnce()
})

it('E3 goes to the top layer where the browser has popovers', () => {
  const showPopover = vi.fn()
  // jsdom has no popover API.
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value: showPopover,
  })
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover')
  })
  render(
    <Toast tone="success" closeLabel="Cerrar aviso" onClose={() => {}}>
      Hecho
    </Toast>,
  )

  expect(showPopover).toHaveBeenCalledOnce()
})

it('goes to the page when its modal leaves in the same render, instead of failing (ticket 414)', () => {
  // As the browser does: a popover out of the page cannot be shown.
  const showPopover = vi.fn(function (this: HTMLElement) {
    if (!this.isConnected) throw new DOMException('disconnected', 'InvalidStateError')
  })
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value: showPopover,
  })
  // The modal is found while rendering and is no longer in the page when the effects run.
  const query = vi
    .spyOn(document, 'querySelector')
    .mockReturnValueOnce(document.createElement('dialog'))
    .mockReturnValue(null)
  onTestFinished(() => {
    query.mockRestore()
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover')
  })

  const { container } = render(
    <Toast tone="error" closeLabel="Cerrar aviso" onClose={() => {}}>
      No se ha podido quitar
    </Toast>,
  )

  expect(container.textContent).toContain('No se ha podido quitar')
  expect(showPopover).toHaveBeenCalledOnce()
})

it('E4 goes inside the open modal dialog, so it is not inert', () => {
  const dialog = document.createElement('dialog')
  document.body.append(dialog)
  // jsdom has no :modal; the dialog stands for the open modal one.
  const query = vi.spyOn(document, 'querySelector').mockReturnValue(dialog)
  onTestFinished(() => {
    query.mockRestore()
    dialog.remove()
  })
  render(
    <Toast tone="error" closeLabel="Cerrar aviso" onClose={() => {}}>
      Hecho
    </Toast>,
  )

  expect(dialog.querySelector('[role="alert"]')).not.toBeNull()
})

it('an info toast inside an open modal is its own status, and goes back to the page when the modal closes (ticket 313)', async () => {
  const dialog = document.createElement('dialog')
  document.body.append(dialog)
  // jsdom has no :modal; the dialog stands for the open modal one while it is in the page.
  const query = vi
    .spyOn(document, 'querySelector')
    .mockImplementation(() => (dialog.isConnected ? dialog : null))
  onTestFinished(() => {
    query.mockRestore()
    dialog.remove()
  })
  const { container } = render(
    <Toast tone="info" action={{ label: 'Recargar', onAction: () => {} }}>
      Hay una versión nueva
    </Toast>,
  )

  expect(dialog.querySelector('[role="status"]')).not.toBeNull()
  expect(container.firstElementChild).toBeNull()

  dialog.remove()

  await waitFor(() => expect(container.firstElementChild?.getAttribute('role')).toBe('none'))
  expect(container.textContent).toContain('Hay una versión nueva')
})

// First wave of #279: the optional action does not exist yet, so it is passed through a spread
// (no excess-property check); T3 writes it as a plain prop and the `it.fails` as `it`.
// Contract: `action={{ label, onAction }}`, a button next to the text, before the close button.
function actionProps(onAction: () => void) {
  return { action: { label: 'Reintentar', onAction } }
}

it('@id:companies-279-2 an error toast with an action shows its button before the close button', () => {
  const onAction = vi.fn()
  render(
    <Toast tone="error" closeLabel="Cerrar aviso" onClose={() => {}} {...actionProps(onAction)}>
      No se pudo cambiar el idioma
    </Toast>,
  )

  const buttons = screen.getAllByRole('button', { hidden: true })
  expect(buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
    'Reintentar',
    'Cerrar aviso',
  ])
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar', hidden: true }))
  expect(onAction).toHaveBeenCalledOnce()
  expect(screen.getByRole('alert', HIDDEN).textContent).toContain('No se pudo cambiar el idioma')
})

it('an info toast is the ink toast of the new version: no role of its own, its action and no close button (ticket 313)', () => {
  const onAction = vi.fn()
  const { container } = render(
    <Toast tone="info" action={{ label: 'Recargar', onAction }}>
      Hay una versión nueva
    </Toast>,
  )

  const toast = container.firstElementChild as HTMLElement
  expect(toast.getAttribute('role')).toBe('none')
  expect(toast.className).toContain('bg-text')
  expect(screen.getAllByRole('button', HIDDEN)).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Recargar', hidden: true }))
  expect(onAction).toHaveBeenCalledOnce()
})

it('a message with an unbreakable text, such as a long URL, wraps inside the toast', () => {
  render(
    <Toast tone="error" closeLabel="Cerrar aviso" onClose={() => {}}>
      No se ha podido copiar:
      https://app.example.test/c/acme/team?filter=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
    </Toast>,
  )

  const message = screen.getByRole('alert', HIDDEN).querySelector('span[dir="auto"]')
  expect(message?.className).toContain('wrap-anywhere')
})
