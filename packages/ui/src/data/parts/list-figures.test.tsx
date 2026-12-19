import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { baseState, page, withFigures } from '../test-support/ui/sample.test-support'
import { stubScreen, unstubScreen } from '../test-support/ui/sample-screen.test-support'
import { renderFigures } from './parts.test-support'

afterEach(unstubScreen)

// #395, «Cifras»: a figure is a shortcut to filters, never a hidden filter. The cards are a radio group.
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
