import { act, fireEvent, render, screen } from '@testing-library/react'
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
    await import('./load-tooltip').then((m) => m.loadTooltip())
  })
  expect(screen.getByRole('button')).toBe(button)

  fireEvent.pointerUp(button, { pointerType: 'mouse' })
  fireEvent.click(button)
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
  })

  expect(onClick).toHaveBeenCalledTimes(1)
})
