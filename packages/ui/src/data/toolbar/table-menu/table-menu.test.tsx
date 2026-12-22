import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import {
  baseState,
  memberConfig,
  plainColumns,
} from '../../test-support/ui/_shared/sample.test-support'
import {
  openMenu,
  stubScreen,
  tooltipOf,
  unstubScreen,
} from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderMenu } from '../_shared/toolbar.test-support'

afterEach(unstubScreen)

// #395, «Menú «…»»: only the table's tools; «Restablecer tabla» only when edited; empty, it is not drawn; its «Columnas
// visibles» and «Ordenar por» submenus.
const trigger = () => screen.queryByRole('button', { name: 'Opciones de la tabla' })

it('#395 the «…» is an icon button named «Opciones de la tabla» with that tooltip, and opens a menu', async () => {
  await renderMenu()

  const button = screen.getByRole('button', { name: 'Opciones de la tabla' })
  expect(button.textContent).toBe('')
  expect(await tooltipOf(button)).toBe('Opciones de la tabla')
  const menu = await openMenu('Opciones de la tabla')
  expect(menu).toBeTruthy()
}, 15_000)

it('#395 on desktop the menu has «Columnas visibles ›» and not «Ordenar por»', async () => {
  await renderMenu()
  await openMenu('Opciones de la tabla')

  expect(
    screen.getByRole('menuitem', { name: 'Columnas visibles' }).getAttribute('aria-haspopup'),
  ).toBe('menu')
  expect(screen.queryByRole('menuitem', { name: 'Ordenar por' })).toBeNull()
})

it('#395 on touch the menu has «Ordenar por ›» and not «Columnas visibles»', async () => {
  stubScreen('touch')
  await renderMenu()
  await openMenu('Opciones de la tabla')

  expect(screen.getByRole('menuitem', { name: 'Ordenar por' }).getAttribute('aria-haspopup')).toBe(
    'menu',
  )
  expect(screen.queryByRole('menuitem', { name: 'Columnas visibles' })).toBeNull()
})

it('#395 «Restablecer tabla» is not there while the table is as it opened', async () => {
  await renderMenu({ state: baseState() })
  await openMenu('Opciones de la tabla')

  expect(screen.queryByRole('menuitem', { name: 'Restablecer tabla' })).toBeNull()
})

it('#395 «Restablecer tabla» appears with any change: search, sort, filters, page size or columns', async () => {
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

it("#395 «Restablecer tabla» goes back to the table's own state: default sort, no filters, its start filters, its hidden columns", async () => {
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

it('#395 with nothing to offer the «…» is not drawn: a short list with no sort, no columns and nothing edited', async () => {
  await renderMenu({ config: memberConfig({ main: false, limit: 5, columns: plainColumns() }) })

  expect(trigger()).toBeNull()
})

it('#395 a menu that leaves out what applies here is not drawn: desktop with only the sort item', async () => {
  await renderMenu({ config: memberConfig({ menu: ['sort'] }) })

  expect(trigger()).toBeNull()
})

it('#395 a short list (not main) has no menu items by default, but its sort stays on touch', async () => {
  stubScreen('touch')
  await renderMenu({ config: memberConfig({ main: false, limit: 5 }) })
  await openMenu('Opciones de la tabla')

  expect(screen.getByRole('menuitem', { name: 'Ordenar por' })).toBeTruthy()
  expect(screen.queryByRole('menuitem', { name: 'Restablecer tabla' })).toBeNull()
})

it('#395 `menu` leaving out `sort` (the tree) leaves it out on touch', async () => {
  stubScreen('touch')
  await renderMenu({ config: memberConfig({ menu: ['reset'] }), state: baseState({ q: 'a' }) })
  await openMenu('Opciones de la tabla')

  expect(screen.queryByRole('menuitem', { name: 'Ordenar por' })).toBeNull()
  expect(screen.getByRole('menuitem', { name: 'Restablecer tabla' })).toBeTruthy()
})

it('#395 with the tree drawn there is no «Ordenar por» on touch; the same list as a table keeps it', async () => {
  stubScreen('touch')
  const config = memberConfig({ tree: { parent: (row) => row.parent } })
  const { unmount } = await renderMenu({ config, mode: 'tree', state: baseState({ q: 'a' }) })
  await openMenu('Opciones de la tabla')

  expect(screen.queryByRole('menuitem', { name: 'Ordenar por' })).toBeNull()
  expect(screen.getByRole('menuitem', { name: 'Restablecer tabla' })).toBeTruthy()
  unmount()

  await renderMenu({ config, mode: 'table' })
  await openMenu('Opciones de la tabla')
  expect(screen.getByRole('menuitem', { name: 'Ordenar por' })).toBeTruthy()
})

it('#395 every item has an icon and its text, so the texts line up', async () => {
  await renderMenu({ state: baseState({ q: 'a' }) })
  await openMenu('Opciones de la tabla')

  for (const item of screen.getAllByRole('menuitem'))
    expect(item.querySelector('svg')).not.toBeNull()
})

// #395, «Columnas visibles: la primera no se oculta; solo en escritorio».
async function openColumns(options: Parameters<typeof renderMenu>[0] = {}) {
  const view = await renderMenu(options)
  await openMenu('Opciones de la tabla')
  fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Columnas visibles' }), {
    key: 'ArrowRight',
  })
  await screen.findAllByRole('menuitemcheckbox')

  return view
}
const column = (name: string) => screen.getByRole('menuitemcheckbox', { name })

it("#395 the submenu lists the columns in the table's order, a checkbox item each, checked when shown", async () => {
  await openColumns()

  const items = screen.getAllByRole('menuitemcheckbox')
  expect(items.map((item) => item.textContent)).toEqual([
    'Nombre',
    'Rol',
    'Alta',
    'Puntos',
    'Correo',
  ])
  expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
    'true',
    'true',
    'true',
    'true',
    'false',
  ])
})

it('#395 the first column is locked: checked and aria-disabled, and a click does nothing', async () => {
  const { onStateChange } = await openColumns()

  fireEvent.click(column('Nombre'))

  expect(column('Nombre').getAttribute('aria-disabled')).toBe('true')
  expect(onStateChange).not.toHaveBeenCalled()
})

it('#395 a click on a shown column hides it', async () => {
  const state = baseState({ page: 2 })
  const { onStateChange } = await openColumns({ state })

  fireEvent.click(column('Rol'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, hidden: ['email', 'role'] })
})

it('#395 a click on a hidden column shows it', async () => {
  const { onStateChange } = await openColumns()

  fireEvent.click(column('Correo'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ hidden: [] }))
})

it('#395 the submenu has no «Dirección» and no sort items', async () => {
  await openColumns()

  expect(
    within(screen.getAllByRole('menu')[1] as HTMLElement).queryByRole('menuitemradio'),
  ).toBeNull()
})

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
const sortSub = () => screen.getAllByRole('menu')[1] as HTMLElement

it('#395 the sortable columns are radios, the sorted one checked: the default sort from the first load', async () => {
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

it('#395 a line, then the group «Dirección»', async () => {
  await openSort()

  expect(within(sortSub()).getByRole('separator')).toBeTruthy()
  expect(within(sortSub()).getByRole('group', { name: 'Dirección' })).toBeTruthy()
})

it('#395 a text column: «Ascendente» / «Descendente», the sorted direction checked', async () => {
  await openSort({ state: baseState({ sort: 'name' }) })

  const direction = within(screen.getByRole('group', { name: 'Dirección' })).getAllByRole(
    'menuitemradio',
  )
  expect(direction.map((item) => item.textContent)).toEqual(['Ascendente', 'Descendente'])
  expect(direction.map((item) => item.getAttribute('aria-checked'))).toEqual(['true', 'false'])
})

it('#395 a date column: «Más antiguos primero» / «Más recientes primero»', async () => {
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

it('#395 a number column: «Menor a mayor» / «Mayor a menor»', async () => {
  await openSort({ state: baseState({ sort: 'points' }) })

  expect(
    within(screen.getByRole('group', { name: 'Dirección' }))
      .getAllByRole('menuitemradio')
      .map((item) => item.textContent),
  ).toEqual(['Menor a mayor', 'Mayor a menor'])
})

it('#395 a state column uses the text words', async () => {
  await openSort({ state: baseState({ sort: 'role' }) })

  expect(
    within(screen.getByRole('group', { name: 'Dirección' }))
      .getAllByRole('menuitemradio')
      .map((item) => item.textContent),
  ).toEqual(['Ascendente', 'Descendente'])
})

it('#395 «Dirección» is never disabled: there is always a sort', async () => {
  await openSort()

  for (const item of within(screen.getByRole('group', { name: 'Dirección' })).getAllByRole(
    'menuitemradio',
  ))
    expect(item.getAttribute('aria-disabled')).not.toBe('true')
})

it('#395 picking a column keeps the direction and goes back to page 1', async () => {
  const state = baseState({ sort: '-name', page: 3, q: 'a' })
  const { onStateChange } = await openSort({ state })

  fireEvent.click(radio('Puntos'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, sort: '-points', page: 1 })
})

it('#395 picking a direction keeps the column', async () => {
  const { onStateChange } = await openSort({ state: baseState({ sort: 'name' }) })

  fireEvent.click(radio('Descendente'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ sort: '-name' }))
})

it('#395 picking «Más antiguos primero» sorts the date ascending, «Más recientes primero» descending', async () => {
  const { onStateChange } = await openSort({ state: baseState({ sort: 'joined' }) })

  fireEvent.click(radio('Más recientes primero'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ sort: '-joined' }))
})
