import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../actions/button'
import { AlertDialog } from './alert-dialog'

// First wave of ticket #369: the closing rule of the dialogs. Esc calls `onCancel`; a click outside
// calls it unless the dialog holds a field; with no `onCancel` neither does anything.

const TITLE = '¿Quitar a esta persona?'
const DESCRIPTION = 'Dejará de ver la empresa.'

function renderDialog({ onCancel, children }: { onCancel?: () => void; children?: ReactNode }) {
  render(
    <AlertDialog
      open
      title={TITLE}
      description={DESCRIPTION}
      actions={<Button>Quitar</Button>}
      {...(onCancel && { onCancel })}
    >
      {children}
    </AlertDialog>,
  )

  return screen.getByRole('alertdialog', { name: TITLE })
}

// The browser turns Esc into the dialog's cancel event; jsdom does not.
const pressEsc = (dialog: HTMLElement) =>
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
// A click on the backdrop reaches the dialog element itself.
const clickOutside = (dialog: HTMLElement) => fireEvent.click(dialog)

describe('AlertDialog with a cancel and no field', () => {
  it('@id:companies-369-4 E4 a click outside calls its cancel, once', () => {
    const onCancel = vi.fn()
    const dialog = renderDialog({ onCancel })

    clickOutside(dialog)

    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('@id:companies-369-4 E4 a click inside it, on its text or its actions, does not', () => {
    const onCancel = vi.fn()
    const dialog = renderDialog({ onCancel })
    // Control: the backdrop does call it, so a call count of one below proves the inside calls nothing.
    clickOutside(dialog)

    fireEvent.click(within(dialog).getByText(TITLE))
    fireEvent.click(within(dialog).getByText(DESCRIPTION))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar' }))

    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('@id:companies-369-4 E4 Esc calls its cancel, once, and the browser does not close it by itself', () => {
    const onCancel = vi.fn()
    const dialog = renderDialog({ onCancel })

    const notPrevented = pressEsc(dialog)

    expect(notPrevented).toBe(false)
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('@id:companies-369-4 E4 it stays rendered: only its owner closes it', () => {
    const onCancel = vi.fn()
    const dialog = renderDialog({ onCancel })

    clickOutside(dialog)
    pressEsc(dialog)

    expect(onCancel).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('alertdialog', { name: TITLE })).toBe(dialog)
  })

  it('@id:companies-369-4 E4 a body with only text is not a field: a click outside still cancels', () => {
    const onCancel = vi.fn()
    const dialog = renderDialog({ onCancel, children: <p>Se avisará por correo.</p> })

    expect(within(dialog).getByText('Se avisará por correo.')).toBeTruthy()
    clickOutside(dialog)

    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('@id:companies-369-4 E4 a hidden input is not a field: a click outside still cancels', () => {
    const onCancel = vi.fn()
    const dialog = renderDialog({ onCancel, children: <input type="hidden" name="id" value="7" /> })

    clickOutside(dialog)

    expect(onCancel).toHaveBeenCalledOnce()
  })
})

describe('AlertDialog with a field', () => {
  const fields = {
    input: <input aria-label="Motivo" />,
    textarea: <textarea aria-label="Motivo" />,
    select: (
      <select aria-label="Motivo">
        <option>a</option>
      </select>
    ),
    'a field inside other markup': (
      <div>
        <label>
          Escribe DELETE
          <input />
        </label>
      </div>
    ),
  }

  it.each(Object.entries(fields))(
    '@id:companies-369-4 E4 with %s a click outside does not call its cancel, but Esc does',
    (_name, field) => {
      const onCancel = vi.fn()
      const dialog = renderDialog({ onCancel, children: field })

      clickOutside(dialog)
      expect(onCancel).not.toHaveBeenCalled()
      pressEsc(dialog)

      expect(onCancel).toHaveBeenCalledOnce()
    },
  )

  it('@id:companies-369-4 E4 the body is drawn under the description and above the actions', () => {
    const dialog = renderDialog({ onCancel: vi.fn(), children: <input aria-label="Motivo" /> })

    const description = within(dialog).getByText(DESCRIPTION)
    const field = within(dialog).getByRole('textbox', { name: 'Motivo' })
    const action = within(dialog).getByRole('button', { name: 'Quitar' })
    const after = (a: Node, b: Node) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING

    expect(after(description, field)).toBeTruthy()
    expect(after(field, action)).toBeTruthy()
  })
})

describe('AlertDialog with no cancel (the new-version notice)', () => {
  // Already true today and kept true: a guard, not a failing test.
  it('@id:companies-369-4 E4 neither Esc nor a click outside does anything, with or without a field', () => {
    for (const children of [undefined, <input key="f" aria-label="Motivo" />]) {
      const { unmount } = render(
        <AlertDialog open title={TITLE} description={DESCRIPTION} actions={<Button>Quitar</Button>}>
          {children}
        </AlertDialog>,
      )
      const dialog = screen.getByRole('alertdialog', { name: TITLE })

      const notPrevented = pressEsc(dialog)
      clickOutside(dialog)
      fireEvent.pointerDown(document.body)

      // Esc is stopped, so the browser does not close it; the dialog is still the one on screen.
      expect(notPrevented).toBe(false)
      expect(screen.getByRole('alertdialog', { name: TITLE })).toBe(dialog)
      unmount()
    }
  })
})
