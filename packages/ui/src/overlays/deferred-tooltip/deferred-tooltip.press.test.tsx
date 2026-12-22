import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { loadTooltip } from '../_shared/load-tooltip'
import { DeferredTooltip } from './deferred-tooltip'

afterEach(() => {
  vi.useRealTimers()
})

// The swap is scheduled when the load resolves; a press that starts before it fires must not lose its element.
it('a pointerdown after the load resolved but before the swap timer keeps the element until the press ends', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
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
  await act(async () => {
    await loadTooltip()
  })
  fireEvent.pointerDown(button, { pointerType: 'mouse' })
  await act(async () => {
    await vi.runAllTimersAsync()
  })
  expect(screen.getByRole('button')).toBe(button)

  fireEvent.pointerUp(button, { pointerType: 'mouse' })
  fireEvent.click(button)
  await act(async () => {
    await vi.runAllTimersAsync()
  })

  expect(onClick).toHaveBeenCalledTimes(1)
})
