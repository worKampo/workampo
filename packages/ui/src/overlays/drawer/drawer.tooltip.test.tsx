import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { loadTooltip } from '../_shared/load-tooltip'
import { Drawer } from './drawer'

const LABELS = {
  close: 'Cerrar',
  discard: {
    title: '¿Descartar los cambios?',
    description: 'Lo que has escrito se perderá.',
    keep: 'Seguir editando',
    confirm: 'Descartar',
  },
}

describe('Drawer, the close button and its lazy tooltip', () => {
  // This file starts with the tooltip chunk not loaded: it finishes loading while the question is open.
  it('«Seguir editando» gives the focus back to the «Cerrar» that the tooltip swap put in place', async () => {
    render(
      <Drawer open type="record" title="Ficha" onClose={vi.fn()} dirty labels={LABELS}>
        <p>Cuerpo</p>
      </Drawer>,
    )
    const close = () => screen.getByRole('button', { name: 'Cerrar' })
    const before = close()
    close().focus()
    fireEvent.click(close())
    const question = await screen.findByRole('alertdialog', { name: LABELS.discard.title })

    await act(async () => {
      await loadTooltip()
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(close()).not.toBe(before)

    fireEvent.click(within(question).getByRole('button', { name: 'Seguir editando' }))

    await waitFor(() => expect(document.activeElement).toBe(close()))
  })
})
