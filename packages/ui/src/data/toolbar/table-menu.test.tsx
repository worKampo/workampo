import { fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { baseState, memberConfig, plainColumns } from '../test-support/ui/sample.test-support'
import {
  openMenu,
  stubScreen,
  tooltipOf,
  unstubScreen,
} from '../test-support/ui/sample-screen.test-support'
import { renderMenu } from './toolbar.test-support'

afterEach(unstubScreen)

// #395, «Menú «…»»: only the table's tools; «Restablecer tabla» only when edited; empty, it is not drawn.
const trigger = () => screen.queryByRole('button', { name: 'Opciones de la tabla' })

it.fails('#395 the «…» is an icon button named «Opciones de la tabla» with that tooltip, and opens a menu', async () => {
  await renderMenu()

  const button = screen.getByRole('button', { name: 'Opciones de la tabla' })
  expect(button.textContent).toBe('')
  expect(await tooltipOf(button)).toBe('Opciones de la tabla')
  const menu = await openMenu('Opciones de la tabla')
  expect(menu).toBeTruthy()
}, 15_000)

it.fails('#395 on desktop the menu has «Columnas visibles ›» and not «Ordenar por»', async () => {
  await renderMenu()
  await openMenu('Opciones de la tabla')

  expect(
    screen.getByRole('menuitem', { name: 'Columnas visibles' }).getAttribute('aria-haspopup'),
  ).toBe('menu')
  expect(screen.queryByRole('menuitem', { name: 'Ordenar por' })).toBeNull()
})

it.fails('#395 on touch the menu has «Ordenar por ›» and not «Columnas visibles»', async () => {
  stubScreen('touch')
  await renderMenu()
  await openMenu('Opciones de la tabla')

  expect(screen.getByRole('menuitem', { name: 'Ordenar por' }).getAttribute('aria-haspopup')).toBe(
    'menu',
  )
  expect(screen.queryByRole('menuitem', { name: 'Columnas visibles' })).toBeNull()
})

it.fails('#395 «Restablecer tabla» is not there while the table is as it opened', async () => {
  await renderMenu({ state: baseState() })
  await openMenu('Opciones de la tabla')

  expect(screen.queryByRole('menuitem', { name: 'Restablecer tabla' })).toBeNull()
})

it.fails('#395 «Restablecer tabla» appears with any change: search, sort, filters, page size or columns', async () => {
  for (const edit of [
    { q: 'ana' },
    { sort: '-name' },
    { f: { role: ['owner'] } },
    { pageSize: 25 as const },
    { hidden: [] },
  ]) {
    const { unmount } = await renderMenu({ state: baseState(edit) })
    await openMenu('Opciones de la tabla')

    expect(screen.getByRole('menuitem', { name: 'Restablecer tabla' })).toBeTruthy()
    unmount()
  }
})

it.fails("#395 «Restablecer tabla» goes back to the table's own state: default sort, no filters, its start filters, its hidden columns", async () => {
  const config = memberConfig({ start: { active: ['yes'] } })
  const { onStateChange } = await renderMenu({
    config,
    state: baseState({
      q: 'x',
      sort: '-points',
      page: 3,
      pageSize: 100,
      f: { role: ['owner'] },
      hidden: [],
    }),
  })
  await openMenu('Opciones de la tabla')

  fireEvent.click(screen.getByRole('menuitem', { name: 'Restablecer tabla' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ f: { active: ['yes'] } }))
})

it.fails('#395 with nothing to offer the «…» is not drawn: a short list with no sort, no columns and nothing edited', async () => {
  await renderMenu({ config: memberConfig({ main: false, limit: 5, columns: plainColumns() }) })

  expect(trigger()).toBeNull()
})

it.fails('#395 a menu that leaves out what applies here is not drawn: desktop with only the sort item', async () => {
  await renderMenu({ config: memberConfig({ menu: ['sort'] }) })

  expect(trigger()).toBeNull()
})

it.fails('#395 a short list (not main) has no menu items by default, but its sort stays on touch', async () => {
  stubScreen('touch')
  await renderMenu({ config: memberConfig({ main: false, limit: 5 }) })
  await openMenu('Opciones de la tabla')

  expect(screen.getByRole('menuitem', { name: 'Ordenar por' })).toBeTruthy()
  expect(screen.queryByRole('menuitem', { name: 'Restablecer tabla' })).toBeNull()
})

it.fails('#395 `menu` leaving out `sort` (the tree) leaves it out on touch', async () => {
  stubScreen('touch')
  await renderMenu({ config: memberConfig({ menu: ['reset'] }), state: baseState({ q: 'a' }) })
  await openMenu('Opciones de la tabla')

  expect(screen.queryByRole('menuitem', { name: 'Ordenar por' })).toBeNull()
  expect(screen.getByRole('menuitem', { name: 'Restablecer tabla' })).toBeTruthy()
})

it.fails('#395 every item has an icon and its text, so the texts line up', async () => {
  await renderMenu({ state: baseState({ q: 'a' }) })
  await openMenu('Opciones de la tabla')

  for (const item of screen.getAllByRole('menuitem'))
    expect(item.querySelector('svg')).not.toBeNull()
})
