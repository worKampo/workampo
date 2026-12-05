import { fireEvent, render, screen } from '@testing-library/react'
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
