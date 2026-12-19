import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { stubScreen, tooltipOf, unstubScreen } from '../test-support/ui/sample-screen.test-support'
import { renderSummary } from './parts.test-support'

afterEach(unstubScreen)

// #395, «Toda la línea de recuentos abre las cifras»: folded, the summary and the arrow are one button, no underline,
// with the tooltip «Mostrar cifras»; open, «Ocultar cifras» with no tooltip.

it.fails('#395 folded: one button with the summary of the figures and the arrow, collapsed', async () => {
  await renderSummary({ open: false })

  const button = screen.getByRole('button')
  expect(button.textContent).toBe('Todos 120 · Activos 4 · Propietarios 1')
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  expect(button.className).not.toContain('underline')
})

it.fails('#395 folded: the tooltip is «Mostrar cifras»', async () => {
  await renderSummary({ open: false })

  expect(await tooltipOf(screen.getByRole('button'))).toBe('Mostrar cifras')
}, 15_000)

it.fails('#395 a click on the folded one asks to open', async () => {
  const { onOpenChange } = await renderSummary({ open: false })

  fireEvent.click(screen.getByRole('button'))

  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true)
})

it.fails('#395 open: only «Ocultar cifras», expanded, and a click asks to fold', async () => {
  const { onOpenChange } = await renderSummary({ open: true })

  const button = screen.getByRole('button', { name: 'Ocultar cifras' })
  expect(button.textContent).toBe('Ocultar cifras')
  expect(button.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(button)

  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
})

it.fails('#395 open: no tooltip', async () => {
  await renderSummary({ open: true })

  const button = screen.getByRole('button', { name: 'Ocultar cifras' })
  act(() => button.focus())
  await new Promise((resolve) => setTimeout(resolve, 400))

  expect(screen.queryByRole('tooltip')).toBeNull()
})

it.fails('#395 below 1024 px there is nothing to open: nothing is drawn', async () => {
  stubScreen('touch')
  const { container } = await renderSummary()

  expect(container.textContent).toBe('')
})
