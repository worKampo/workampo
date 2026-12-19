import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import {
  baseState,
  MEMBERS,
  memberConfig,
  withFigures,
} from './test-support/ui/sample.test-support'
import { stubScreen, unstubScreen } from './test-support/ui/sample-screen.test-support'
import { renderList } from './toolbar/harness.test-support'

afterEach(unstubScreen)

// #395, «Por debajo de 1024 px no hay tarjetas de cifras» and the cards of touch (components.md «Card list»).
const SELECT = { select: { bulk: [{ id: 'x', label: 'Eliminar', act: () => undefined }] } }

it.fails('#395 on touch the rows are cards, not a table', async () => {
  stubScreen('touch')
  await renderList()

  expect(screen.queryByRole('table')).toBeNull()
  const cards = screen.getAllByRole('listitem')
  expect(cards).toHaveLength(MEMBERS.length)
  expect(cards[0]?.textContent).toContain('Tarjeta de Lucía Ortega')
})

it.fails("#395 the cards follow the order of the rows, which is the table's", async () => {
  stubScreen('touch')
  await renderList()

  expect(screen.getAllByRole('listitem').map((card) => card.textContent)).toEqual(
    MEMBERS.map((member) => `Tarjeta de ${member.name}`),
  )
})

it.fails('#395 on desktop the same rows are a table and there are no cards', async () => {
  stubScreen('desktop')
  await renderList()

  expect(screen.getByRole('table')).toBeTruthy()
  expect(screen.queryAllByRole('listitem')).toHaveLength(0)
})

it.fails("#395 a card has its checkbox when the list selects, and it selects like the table's", async () => {
  stubScreen('touch')
  await renderList({ config: memberConfig(SELECT) })

  const card = screen.getAllByRole('listitem')[1] as HTMLElement
  fireEvent.click(within(card).getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  expect(screen.getByRole('status').textContent).toBe('1 seleccionado')
})

it.fails('#395 on touch there are no figure cards, even with the figures open', async () => {
  stubScreen('touch')
  await renderList({ config: withFigures(), figuresOpen: true })

  expect(screen.queryByRole('radiogroup', { name: 'Cifras' })).toBeNull()
})

it.fails("#395 on touch the figure's filter is in «Filtros»", async () => {
  stubScreen('touch')
  await renderList({ config: withFigures() })

  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))

  expect(
    within(screen.getByRole('dialog', { name: 'Filtros' })).getByRole('checkbox', {
      name: /Activo/,
    }),
  ).toBeTruthy()
})

it.fails('#395 on touch the sort is in the «…» menu', async () => {
  stubScreen('touch')
  const { onStateChange } = await renderList({ state: baseState({ sort: 'name' }) })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Opciones de la tabla' }), { key: 'Enter' })
  fireEvent.keyDown(await screen.findByRole('menuitem', { name: 'Ordenar por' }), {
    key: 'ArrowRight',
  })

  fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Descendente' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ sort: '-name' }))
})
