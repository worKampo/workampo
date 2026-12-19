import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { baseState } from '../test-support/ui/sample.test-support'
import { stubScreen, tooltipOf, unstubScreen } from '../test-support/ui/sample-screen.test-support'
import { renderButton } from './filters.test-support'

afterEach(unstubScreen)

// #395, «Botón Filtros»: icon only, its accessible name and tooltip say what is on, a count and a × to clear.
const trigger = (name: string) => screen.getByRole('button', { name })
const ACTIVE = { role: ['member'], active: ['yes'] }

it.fails('#395 with no filters it is an icon button named «Filtros», with no text and no ×', async () => {
  await renderButton()

  const button = trigger('Filtros')
  expect(button.textContent).toBe('')
  expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  expect(screen.queryByRole('button', { name: 'Quitar filtros' })).toBeNull()
})

it.fails('#395 its tooltip says the same as its name', async () => {
  await renderButton()

  expect(await tooltipOf(trigger('Filtros'))).toBe('Filtros')
}, 15_000)

it.fails('#395 with one or two filters on, the name and the tooltip list them: «Filtros: Miembro, Activo»', async () => {
  await renderButton({ state: baseState({ f: ACTIVE }) })

  const button = trigger('Filtros: Miembro, Activo')
  expect(await tooltipOf(button)).toBe('Filtros: Miembro, Activo')
}, 15_000)

it.fails('#395 with more than two filters on it says the count: «Filtros (3)»', async () => {
  await renderButton({ state: baseState({ f: { role: ['owner', 'admin'], active: ['yes'] } }) })

  expect(trigger('Filtros (3)')).toBeTruthy()
})

it.fails('#395 with filters on there is a count in ink and the × «Quitar filtros»', async () => {
  await renderButton({ state: baseState({ f: ACTIVE }) })

  expect(trigger('Filtros: Miembro, Activo').textContent).toBe('2')
  expect(trigger('Quitar filtros')).toBeTruthy()
})

it.fails('#395 the × clears the filters and goes back to page 1, keeping the search and the sort', async () => {
  const state = baseState({ q: 'ana', sort: '-role', page: 3, f: ACTIVE })
  const { onStateChange } = await renderButton({ state })

  fireEvent.click(trigger('Quitar filtros'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, f: {}, page: 1 })
})

it.fails('#395 the default of a single group does not count: it names nothing and shows no ×', async () => {
  await renderButton({ manyGroups: true, state: baseState({ f: { period: ['30d'] } }) })

  expect(trigger('Filtros')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Quitar filtros' })).toBeNull()
})

it.fails('#395 a list that opens with `start` filters names them from the first load', async () => {
  await renderButton({ state: baseState({ f: { role: ['owner', 'admin'] } }) })

  expect(trigger('Filtros: Propietario, Administrador')).toBeTruthy()
})

it.fails('#395 it opens the panel as a dialog and says so (aria-haspopup, aria-expanded)', async () => {
  await renderButton()
  const button = trigger('Filtros')
  expect(button.getAttribute('aria-haspopup')).toBe('dialog')
  expect(button.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(button)

  expect(button.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('dialog', { name: 'Filtros' })).toBeTruthy()
})

it.fails('#395 «Mostrar» in the panel applies the draft to the state, from page 1', async () => {
  const { onStateChange } = await renderButton({ state: baseState({ page: 4 }) })
  fireEvent.click(trigger('Filtros'))

  fireEvent.click(within(screen.getByRole('dialog')).getByRole('checkbox', { name: /Propietario/ }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Mostrar/ }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(
    baseState({ page: 1, f: { role: ['owner'] } }),
  )
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.fails('#395 closing the panel without «Mostrar» changes nothing', async () => {
  const { onStateChange } = await renderButton()
  fireEvent.click(trigger('Filtros'))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('checkbox', { name: /Propietario/ }))

  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

  expect(onStateChange).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.fails('#395 on touch the panel is a sheet (a dialog) with the same two levels', async () => {
  stubScreen('touch')
  await renderButton({ manyGroups: true })

  fireEvent.click(trigger('Filtros'))

  const sheet = screen.getByRole('dialog', { name: 'Filtros' })
  expect(within(sheet).getByRole('button', { name: 'Rol: Todos' })).toBeTruthy()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Rol: Todos' }))
  expect(within(sheet).getByRole('button', { name: 'Filtros' })).toBeTruthy()
  expect(within(sheet).getAllByRole('checkbox')).toHaveLength(3)
})

it.fails('#395 the options count comes from `counts`', async () => {
  await renderButton({
    counts: { role: { owner: 9, admin: 8, member: 7 }, active: { yes: 6, no: 5 } },
  })
  fireEvent.click(trigger('Filtros'))

  expect(screen.getByRole('checkbox', { name: /Propietario/ }).closest('label')?.textContent).toBe(
    'Propietario9',
  )
})
