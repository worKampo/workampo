import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { LABELS } from '../../test-support/_shared/labels.test-support'
import { baseState, page, withFigures } from '../../test-support/ui/_shared/sample.test-support'
import {
  stubScreen,
  tooltipOf,
  unstubScreen,
} from '../../test-support/ui/_shared/sample-screen.test-support'
import { FiguresSummary } from '../_shared/figures-summary'
import { renderFigures, renderSummary } from '../_shared/parts.test-support'

afterEach(unstubScreen)

// #395, «Cifras» and its summary line, on a list without views (with them: `data-list/views/views.figures.test.tsx`). «Cifras»: a figure is a shortcut to filters, never a hidden filter. The cards are a radio group.
const group = () => screen.getByRole('radiogroup', { name: 'Cifras' })
const figure = (name: RegExp) => within(group()).getByRole('radio', { name })

it('#395 the figures are a radiogroup «Cifras» with one radio per figure, with its number', async () => {
  await renderFigures()

  expect(
    within(group())
      .getAllByRole('radio')
      .map((radio) => radio.textContent),
  ).toEqual(['Todos120', 'Activos4', 'Propietarios1'])
})

it('#395 the number of a figure comes from `counts`, the whole from the total, and its own `value` wins', async () => {
  await renderFigures({
    data: page({ total: 77, counts: { role: { owner: 5 }, active: { yes: 31 } } }),
  })

  expect(figure(/Todos/).textContent).toBe('Todos77')
  expect(figure(/Activos/).textContent).toBe('Activos31')
  expect(figure(/Propietarios/).textContent).toBe('Propietarios1')
})

it('#395 the «all» figure is checked when there are no filters', async () => {
  await renderFigures({ state: baseState({ f: {} }) })

  expect(figure(/Todos/).getAttribute('aria-checked')).toBe('true')
  expect(figure(/Activos/).getAttribute('aria-checked')).toBe('false')
})

it('#395 a figure is checked when the filters match it, and the all figure is not', async () => {
  await renderFigures({ state: baseState({ f: { active: ['yes'] } }) })

  expect(figure(/Activos/).getAttribute('aria-checked')).toBe('true')
  expect(figure(/Todos/).getAttribute('aria-checked')).toBe('false')
})

it('#395 filters that match no figure leave every figure unchecked', async () => {
  await renderFigures({ state: baseState({ f: { active: ['yes'], role: ['admin'] } }) })

  for (const radio of within(group()).getAllByRole('radio'))
    expect(radio.getAttribute('aria-checked')).toBe('false')
})

it('#395 choosing a figure sets its filters, replacing the others, and goes back to page 1', async () => {
  const state = baseState({ q: 'ana', page: 3, f: { role: ['admin'] } })
  const { onStateChange } = await renderFigures({ state })

  fireEvent.click(figure(/Activos/))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({
    ...state,
    page: 1,
    f: { active: ['yes'] },
  })
})

it('#395 choosing the all figure clears the filters', async () => {
  const state = baseState({ f: { active: ['yes'] } })
  const { onStateChange } = await renderFigures({ state })

  fireEvent.click(figure(/Todos/))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, f: {} })
})

it('#395 the chosen one is white with a 1 px border in the text colour', async () => {
  await renderFigures({ state: baseState({ f: { active: ['yes'] } }) })

  const classes = figure(/Activos/).className
  expect(classes).toContain('bg-surface')
  expect(classes).toMatch(/border-text\b|border-text-1\b/)
})

it('#395 below 1024 px there are no figure cards', async () => {
  stubScreen('touch')
  await renderFigures()

  expect(screen.queryByRole('radiogroup')).toBeNull()
})

it('#395 a list with no figures draws nothing', async () => {
  const { container } = await renderFigures({ config: withFigures({ figures: [] }) })

  expect(container.textContent).toBe('')
})

it('#395 one tab stop: the chosen figure, or the first when none is', async () => {
  await renderFigures({ state: baseState({ f: { active: ['yes'] } }) })

  expect(figure(/Activos/).getAttribute('tabindex')).toBe('0')
  expect(figure(/Todos/).getAttribute('tabindex')).toBe('-1')
})

it('#395 the arrows move the focus and choose the next figure, round the ends', async () => {
  const { onStateChange } = await renderFigures()
  const all = figure(/Todos/)
  all.focus()

  fireEvent.keyDown(all, { key: 'ArrowRight' })

  expect(document.activeElement).toBe(figure(/Activos/))
  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ f: { active: ['yes'] }, page: 1 }),
  )
  fireEvent.keyDown(all, { key: 'ArrowLeft' })
  expect(document.activeElement).toBe(figure(/Propietarios/))
})

it('#395 a figure has the focus ring', async () => {
  await renderFigures()

  expect(figure(/Todos/).className).toContain('focus-visible:outline-ui')
})

// Then «Toda la línea de recuentos abre las cifras»: folded, the summary and the arrow are one button, no underline,
// with the tooltip «Mostrar cifras»; open, «Ocultar cifras» with no tooltip.

it('#395 folded: one button with the summary of the figures and the arrow, collapsed', async () => {
  await renderSummary({ open: false })

  const button = screen.getByRole('button')
  expect(button.textContent).toBe('Todos 120 · Activos 4 · Propietarios 1')
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  expect(button.className).not.toContain('underline')
})

it('#395 folded: the tooltip is «Mostrar cifras»', async () => {
  await renderSummary({ open: false })

  expect(await tooltipOf(screen.getByRole('button'))).toBe('Mostrar cifras')
}, 15_000)

it('#395 a click on the folded one asks to open', async () => {
  const { onOpenChange } = await renderSummary({ open: false })

  fireEvent.click(screen.getByRole('button'))

  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true)
})

it('#395 open: only «Ocultar cifras», expanded, and a click asks to fold', async () => {
  const { onOpenChange } = await renderSummary({ open: true })

  const button = screen.getByRole('button', { name: 'Ocultar cifras' })
  expect(button.textContent).toBe('Ocultar cifras')
  expect(button.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(button)

  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
})

it('#395 open: no tooltip', async () => {
  await renderSummary({ open: true })

  const button = screen.getByRole('button', { name: 'Ocultar cifras' })
  act(() => button.focus())
  await new Promise((resolve) => setTimeout(resolve, 400))

  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('#395 below 1024 px there is nothing to open: nothing is drawn', async () => {
  stubScreen('touch')
  const { container } = await renderSummary()

  expect(container.textContent).toBe('')
})

it("#395 a figure with a single group's default is chosen when the filters are at it", async () => {
  const config = withFigures({
    manyGroups: true,
    figures: [{ id: 'p', label: 'Treinta', set: { period: ['30d'] } }],
  })
  await renderFigures({ config, state: baseState({ f: { period: ['30d'] } }) })

  expect(figure(/Treinta/).getAttribute('aria-checked')).toBe('true')
})

it('#395 the focus stays on the button when the figures open and fold', async () => {
  const { rerender } = await renderSummary({ open: false })
  const folded = screen.getByRole('button')
  folded.focus()
  fireEvent.click(folded)

  rerender(
    <FiguresSummary
      config={withFigures()}
      labels={LABELS}
      data={page({ total: 120 })}
      open={true}
      onOpenChange={vi.fn()}
    />,
  )

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Ocultar cifras' }))
})
