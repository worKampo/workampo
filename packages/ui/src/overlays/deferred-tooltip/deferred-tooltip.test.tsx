import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { DeferredTooltip } from './deferred-tooltip'

// A press that starts before the tooltip arrives and ends after it must still click the same button once.
it('keeps a press in progress: the load resolving between pointerdown and pointerup still fires the click once', async () => {
  const onClick = vi.fn()
  render(
    <DeferredTooltip content="Copiar enlace">
      <button type="button" onClick={onClick}>
        Copiar
      </button>
    </DeferredTooltip>,
  )
  const button = screen.getByRole('button')

  fireEvent.pointerEnter(button, { pointerType: 'mouse' })
  fireEvent.pointerDown(button, { pointerType: 'mouse' })
  // The tooltip chunk arrives while the button is held.
  await act(async () => {
    await import('../_shared/load-tooltip').then((m) => m.loadTooltip())
  })
  expect(screen.getByRole('button')).toBe(button)

  fireEvent.pointerUp(button, { pointerType: 'mouse' })
  fireEvent.click(button)
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
  })

  expect(onClick).toHaveBeenCalledTimes(1)
})

it('@id:companies-613-6 portals into the dialog around its trigger, where it can be seen', async () => {
  render(
    <dialog open data-testid="drawer">
      <DeferredTooltip content="Descartar cambios · Esc">
        <button type="button">Descartar</button>
      </DeferredTooltip>
    </dialog>,
  )

  fireEvent.focus(screen.getByRole('button'))

  const tooltip = await screen.findByRole('tooltip', {}, { timeout: 5000 })
  expect(screen.getByTestId('drawer').contains(tooltip)).toBe(true)
})

// N#607: the pointer rests over the button while the tooltip loads, and never moves again.
it('@id:companies-613-6 opens at once when it loads under a pointer that is still over the button', async () => {
  vi.resetModules()
  const { DeferredTooltip: Fresh } = await import('./deferred-tooltip')
  render(
    <Fresh content="Guardar · Enter">
      <button type="button">Guardar</button>
    </Fresh>,
  )

  fireEvent.pointerEnter(screen.getByRole('button'), { pointerType: 'mouse' })

  expect((await screen.findByRole('tooltip', {}, { timeout: 5000 })).textContent).toBe(
    'Guardar · Enter',
  )

  // On the way to the tooltip and on it, it stays.
  fireEvent.pointerMove(screen.getAllByText('Guardar · Enter')[0] as HTMLElement, {
    pointerType: 'mouse',
  })
  expect(screen.getByRole('tooltip')).toBeTruthy()

  // A pointer that jumps away never entered the remounted button, as far as Radix knows.
  fireEvent.pointerMove(document.body, { pointerType: 'mouse' })

  await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
})
