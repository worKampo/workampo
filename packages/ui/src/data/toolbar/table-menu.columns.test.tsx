import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { baseState } from '../test-support/ui/sample.test-support'
import { openMenu } from '../test-support/ui/sample-screen.test-support'
import { renderMenu } from './toolbar.test-support'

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

it.fails("#395 the submenu lists the columns in the table's order, a checkbox item each, checked when shown", async () => {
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

it.fails('#395 the first column is locked: checked and aria-disabled, and a click does nothing', async () => {
  const { onStateChange } = await openColumns()

  fireEvent.click(column('Nombre'))

  expect(column('Nombre').getAttribute('aria-disabled')).toBe('true')
  expect(onStateChange).not.toHaveBeenCalled()
})

it.fails('#395 a click on a shown column hides it', async () => {
  const state = baseState({ page: 2 })
  const { onStateChange } = await openColumns({ state })

  fireEvent.click(column('Rol'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, hidden: ['email', 'role'] })
})

it.fails('#395 a click on a hidden column shows it', async () => {
  const { onStateChange } = await openColumns()

  fireEvent.click(column('Correo'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ hidden: [] }))
})

it.fails('#395 the submenu has no «Dirección» and no sort items', async () => {
  await openColumns()

  expect(
    within(screen.getAllByRole('menu')[1] as HTMLElement).queryByRole('menuitemradio'),
  ).toBeNull()
})
