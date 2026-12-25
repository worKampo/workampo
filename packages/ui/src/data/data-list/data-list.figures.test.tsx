import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  baseState,
  memberConfig,
  withFigures,
} from '../test-support/ui/_shared/sample.test-support'
import { renderList } from '../toolbar/_shared/toolbar.test-support'

// #395, «Cifras»: `DataList` draws the cards when the person's preference (`figuresOpen`) is open; the summary button
// is its own component in the page's subtitle. The preference is the page's (`useFiguresOpen`): the props carry it.
const group = () => screen.queryByRole('radiogroup', { name: 'Cifras' })

it('#395 folded (the default): nothing is drawn of the figures', async () => {
  await renderList({ config: withFigures() })

  expect(group()).toBeNull()
})

it('#395 open: the cards come first in the block, before the toolbar', async () => {
  await renderList({ config: withFigures(), figuresOpen: true })

  const cards = group() as HTMLElement
  expect(cards).toBeTruthy()
  expect(
    Boolean(
      cards.compareDocumentPosition(screen.getByRole('searchbox')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ),
  ).toBe(true)
})

it('#395 open, with no filters the «all» figure is checked', async () => {
  await renderList({ config: withFigures(), figuresOpen: true })

  expect(
    within(group() as HTMLElement)
      .getByRole('radio', { name: /Todos/ })
      .getAttribute('aria-checked'),
  ).toBe('true')
})

// On a list without views a figure is only its filters; with them it is a view (`views/views.figures.test.tsx`).
it('#395 choosing a figure sets its filters, the filters button says so, and the figure stays checked', async () => {
  const { onStateChange } = await renderList({
    config: withFigures({ viewsOn: false }),
    figuresOpen: true,
  })

  fireEvent.click(within(group() as HTMLElement).getByRole('radio', { name: /Activos/ }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ f: { active: ['yes'] } }))
  expect(screen.getByRole('button', { name: 'Filtros: Activo' })).toBeTruthy()
  expect(
    within(group() as HTMLElement)
      .getByRole('radio', { name: /Activos/ })
      .getAttribute('aria-checked'),
  ).toBe('true')
})

it('#395 choosing filters by hand that equal a figure checks that figure', async () => {
  await renderList({ config: withFigures({ viewsOn: false }), figuresOpen: true })
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  const panel = screen.getByRole('dialog', { name: 'Filtros' })

  fireEvent.click(within(panel).getByRole('checkbox', { name: /Propietario/ }))
  fireEvent.click(within(panel).getByRole('button', { name: /^Mostrar/ }))

  expect(
    within(group() as HTMLElement)
      .getByRole('radio', { name: /Propietarios/ })
      .getAttribute('aria-checked'),
  ).toBe('true')
})

it('#395 a list with no `figures` never draws them, open or not', async () => {
  await renderList({ config: memberConfig(), figuresOpen: true })

  expect(group()).toBeNull()
})
