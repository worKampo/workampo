import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { loadTooltip } from '../_shared/load-tooltip'
import { DeferredTooltip } from './deferred-tooltip'

afterEach(() => {
  vi.useRealTimers()
})

it('a load started by focus does not take the focus back after the person moved on', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  render(
    <>
      <DeferredTooltip content="Copiar enlace">
        <button type="button">Copiar</button>
      </DeferredTooltip>
      <button type="button">Siguiente</button>
    </>,
  )

  act(() => screen.getByRole('button', { name: 'Copiar' }).focus())
  // Tab away before the chunk arrives.
  act(() => screen.getByRole('button', { name: 'Siguiente' }).focus())
  await act(async () => {
    await loadTooltip()
  })
  await act(async () => {
    await vi.runAllTimersAsync()
  })

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Siguiente' }))
})
