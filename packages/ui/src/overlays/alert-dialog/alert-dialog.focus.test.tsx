import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { AlertDialog } from './alert-dialog'

// The trigger that opened the question may be swapped for an equal one while it is open (a lazy tooltip wraps it).
function Host({ returnFocus }: { returnFocus?: () => HTMLElement | null }) {
  const [open, setOpen] = useState(false)
  const [generation, setGeneration] = useState(0)

  return (
    <>
      <button key={generation} type="button" data-opener onClick={() => setOpen(true)}>
        Abrir {generation}
      </button>
      <button type="button" onClick={() => setGeneration((value) => value + 1)}>
        Cambiar
      </button>
      <AlertDialog
        open={open}
        title="Pregunta"
        description="¿Seguro?"
        returnFocus={returnFocus}
        actions={
          <button type="button" onClick={() => setOpen(false)}>
            Seguir
          </button>
        }
      />
    </>
  )
}

const current = () => document.querySelector<HTMLElement>('[data-opener]')

describe('AlertDialog focus', () => {
  it('gives the focus back to the element that returnFocus resolves when the opener was replaced', async () => {
    render(<Host returnFocus={current} />)
    const first = screen.getByRole('button', { name: 'Abrir 0' })
    first.focus()
    fireEvent.click(first)
    await screen.findByRole('alertdialog')
    // Not through the dialog: the replaced trigger is outside it, reached with the DOM.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cambiar', hidden: true }))
    })
    expect(first.isConnected).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Seguir' }))

    await waitFor(() => expect(document.activeElement).toBe(current()))
    expect(document.activeElement?.textContent).toBe('Abrir 1')
  })

  it('gives the focus back to the opener itself when it is still there', async () => {
    render(<Host returnFocus={() => null} />)
    const first = screen.getByRole('button', { name: 'Abrir 0' })
    first.focus()
    fireEvent.click(first)
    await screen.findByRole('alertdialog')

    fireEvent.click(screen.getByRole('button', { name: 'Seguir' }))

    await waitFor(() => expect(document.activeElement).toBe(first))
  })
})
