import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderRoute } from './toolbar/harness.test-support'

// #395, «URL»: the page's route validates its search params with `listStateFromSearch`, gives `DataList` the state and
// writes the next one back with `listStateToSearch` (`replace`, defaults left out). Reloading or sharing the link draws
// the same table. The codec is T1's; these tests go through the props.
const header = (name: string) => screen.getByRole('columnheader', { name })

it.fails('#395 an empty URL draws the default table: default sort marked, no filters, 50 rows a page', async () => {
  await renderRoute({})

  expect(header('Nombre').getAttribute('aria-sort')).toBe('ascending')
  expect(screen.getByRole('button', { name: 'Filtros' })).toBeTruthy()
  expect(
    (screen.getByRole('combobox', { name: 'Filas por página' }) as HTMLSelectElement).value,
  ).toBe('50')
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
})

it.fails('#395 the URL says everything: search, sort, page size, columns and filters come back drawn', async () => {
  await renderRoute({
    q: 'ana',
    sort: '-joined',
    pageSize: '25',
    cols: 'name,role,joined',
    'f.role': 'owner,admin',
    'f.active': 'yes',
  })

  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('ana')
  expect(header('Alta').getAttribute('aria-sort')).toBe('descending')
  expect(
    (screen.getByRole('combobox', { name: 'Filas por página' }) as HTMLSelectElement).value,
  ).toBe('25')
  expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
    'Nombre',
    'Rol',
    'Alta',
  ])
  expect(screen.getByRole('button', { name: 'Filtros (3)' })).toBeTruthy()
})

it.fails('#395 a value the page does not know is ignored, never an error', async () => {
  await renderRoute({
    sort: '-nope',
    pageSize: '7',
    'f.role': 'ghost',
    'f.nowhere': 'x',
    cols: 'name,zzz',
  })

  expect(header('Nombre').getAttribute('aria-sort')).toBe('ascending')
  expect(
    (screen.getByRole('combobox', { name: 'Filas por página' }) as HTMLSelectElement).value,
  ).toBe('50')
  expect(screen.getByRole('button', { name: 'Filtros' })).toBeTruthy()
})

it.fails('#395 a click on a header writes `sort`, and the default sort is never written', async () => {
  const { writes } = await renderRoute({})

  fireEvent.click(within(header('Rol')).getByRole('button'))
  expect(writes.at(-1)).toEqual({ sort: 'role' })
  fireEvent.click(within(header('Nombre')).getByRole('button'))

  expect(writes.at(-1)).toEqual({})
  expect(header('Nombre').getAttribute('aria-sort')).toBe('ascending')
})

it.fails('#395 the filters, the search and the page size go to the URL without their defaults', async () => {
  const { writes } = await renderRoute({})
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  const panel = screen.getByRole('dialog', { name: 'Filtros' })
  fireEvent.click(within(panel).getByRole('checkbox', { name: /Propietario/ }))
  fireEvent.click(within(panel).getByRole('checkbox', { name: /Administrador/ }))
  fireEvent.click(within(panel).getByRole('button', { name: /^Mostrar/ }))
  expect(writes.at(-1)).toEqual({ 'f.role': 'owner,admin' })

  fireEvent.change(screen.getByRole('combobox', { name: 'Filas por página' }), {
    target: { value: '25' },
  })

  expect(writes.at(-1)).toEqual({ pageSize: '25', 'f.role': 'owner,admin' })
})

it.fails('#395 the shown columns go to `cols`, the default hidden ones left out until changed', async () => {
  const { writes } = await renderRoute({})
  fireEvent.keyDown(screen.getByRole('button', { name: 'Opciones de la tabla' }), { key: 'Enter' })
  fireEvent.keyDown(await screen.findByRole('menuitem', { name: 'Columnas visibles' }), {
    key: 'ArrowRight',
  })

  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Puntos' }))

  expect(writes.at(-1)).toEqual({ cols: 'name,role,joined' })
})

it.fails('#395 round trip: what one render wrote, a fresh render of the same URL draws the same', async () => {
  const first = await renderRoute({})
  fireEvent.click(within(header('Alta')).getByRole('button'))
  fireEvent.click(within(header('Alta')).getByRole('button'))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'lu' } })
  await screen.findByDisplayValue('lu')
  const search = first.writes.at(-1) ?? {}
  first.unmount()

  await renderRoute(search)

  expect(header('Alta').getAttribute('aria-sort')).toBe('descending')
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('lu')
})

it.fails("#395 the page's other params are not the table's: a route with `view=` or `tab=` still draws the default table", async () => {
  await renderRoute({ tab: 'x', other: ['a', 'b'] })

  expect(header('Nombre').getAttribute('aria-sort')).toBe('ascending')
})
