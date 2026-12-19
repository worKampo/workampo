import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { baseState } from '../test-support/ui/sample.test-support'
import { openMenu, stubScreen, unstubScreen } from '../test-support/ui/sample-screen.test-support'
import { renderMenu } from './toolbar.test-support'

afterEach(unstubScreen)

// #395, «Ordenar por ›» on touch (the person, 2026-12-08): the columns, a line and «Dirección», named by the column's type.
async function openSort(options: Parameters<typeof renderMenu>[0] = {}) {
  stubScreen('touch')
  const view = await renderMenu(options)
  await openMenu('Opciones de la tabla')
  fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Ordenar por' }), { key: 'ArrowRight' })
  await screen.findAllByRole('menuitemradio')

  return view
}
const radio = (name: string) => screen.getByRole('menuitemradio', { name })
const sub = () => screen.getAllByRole('menu')[1] as HTMLElement

it.fails('#395 the sortable columns are radios, the sorted one checked: the default sort from the first load', async () => {
  await openSort({ state: baseState({ sort: 'name' }) })

  const by = within(screen.getByRole('group', { name: 'Ordenar por' })).getAllByRole(
    'menuitemradio',
  )
  expect(by.map((item) => item.textContent)).toEqual(['Nombre', 'Rol', 'Alta', 'Puntos'])
  expect(by.map((item) => item.getAttribute('aria-checked'))).toEqual([
    'true',
    'false',
    'false',
    'false',
  ])
})

it.fails('#395 a line, then the group «Dirección»', async () => {
  await openSort()

  expect(within(sub()).getByRole('separator')).toBeTruthy()
  expect(within(sub()).getByRole('group', { name: 'Dirección' })).toBeTruthy()
})

it.fails('#395 a text column: «Ascendente» / «Descendente», the sorted direction checked', async () => {
  await openSort({ state: baseState({ sort: 'name' }) })

  const direction = within(screen.getByRole('group', { name: 'Dirección' })).getAllByRole(
    'menuitemradio',
  )
  expect(direction.map((item) => item.textContent)).toEqual(['Ascendente', 'Descendente'])
  expect(direction.map((item) => item.getAttribute('aria-checked'))).toEqual(['true', 'false'])
})

it.fails('#395 a date column: «Más antiguos primero» / «Más recientes primero»', async () => {
  await openSort({ state: baseState({ sort: '-joined' }) })

  const direction = within(screen.getByRole('group', { name: 'Dirección' })).getAllByRole(
    'menuitemradio',
  )
  expect(direction.map((item) => item.textContent)).toEqual([
    'Más antiguos primero',
    'Más recientes primero',
  ])
  expect(direction.map((item) => item.getAttribute('aria-checked'))).toEqual(['false', 'true'])
})

it.fails('#395 a number column: «Menor a mayor» / «Mayor a menor»', async () => {
  await openSort({ state: baseState({ sort: 'points' }) })

  expect(
    within(screen.getByRole('group', { name: 'Dirección' }))
      .getAllByRole('menuitemradio')
      .map((item) => item.textContent),
  ).toEqual(['Menor a mayor', 'Mayor a menor'])
})

it.fails('#395 a state column uses the text words', async () => {
  await openSort({ state: baseState({ sort: 'role' }) })

  expect(
    within(screen.getByRole('group', { name: 'Dirección' }))
      .getAllByRole('menuitemradio')
      .map((item) => item.textContent),
  ).toEqual(['Ascendente', 'Descendente'])
})

it.fails('#395 «Dirección» is never disabled: there is always a sort', async () => {
  await openSort()

  for (const item of within(screen.getByRole('group', { name: 'Dirección' })).getAllByRole(
    'menuitemradio',
  ))
    expect(item.getAttribute('aria-disabled')).not.toBe('true')
})

it.fails('#395 picking a column keeps the direction and goes back to page 1', async () => {
  const state = baseState({ sort: '-name', page: 3, q: 'a' })
  const { onStateChange } = await openSort({ state })

  fireEvent.click(radio('Puntos'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, sort: '-points', page: 1 })
})

it.fails('#395 picking a direction keeps the column', async () => {
  const { onStateChange } = await openSort({ state: baseState({ sort: 'name' }) })

  fireEvent.click(radio('Descendente'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ sort: '-name' }))
})

it.fails('#395 picking «Más antiguos primero» sorts the date ascending, «Más recientes primero» descending', async () => {
  const { onStateChange } = await openSort({ state: baseState({ sort: 'joined' }) })

  fireEvent.click(radio('Más recientes primero'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ sort: '-joined' }))
})
