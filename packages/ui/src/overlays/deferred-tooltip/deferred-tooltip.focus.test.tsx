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

it('the swap does not take the focus back when the person moves on before it is painted', async () => {
  // The code is loaded once for the whole module: a new one starts without it.
  vi.resetModules()
  const { DeferredTooltip } = await import('./deferred-tooltip')
  const { loadTooltip } = await import('../_shared/load-tooltip')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  render(
    <>
      <DeferredTooltip content="Copiar enlace">
        <button type="button">Copiar</button>
      </DeferredTooltip>
      <button type="button">Siguiente</button>
    </>,
  )
  const first = screen.getByRole('button', { name: 'Copiar' })

  act(() => first.focus())
  await act(async () => {
    await loadTooltip()
  })
  // The swap is decided with the focus still on the trigger, and painted when `act` ends: Tab goes in between.
  act(() => {
    vi.runAllTimers()
    screen.getByRole('button', { name: 'Siguiente' }).focus()
  })

  expect(screen.getByRole('button', { name: 'Copiar' })).not.toBe(first)
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Siguiente' }))
})
