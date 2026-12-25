import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  button,
  chooseView,
  mount,
  openFilters,
} from '../../test-support/ui/_shared/sample-views.test-support'

// #396, the URL of a table with views: `view=` when it is not home, and only what differs from the view.
const pageSize = () =>
  screen.getByRole('combobox', { name: 'Filas por página' }) as HTMLSelectElement

it.fails('#396 `view=` draws the view’s filters, and the other params what differs from it', async () => {
  await mount({ view: 'inactive', q: 'ana', pageSize: '25' })

  expect(button('Vista: Inactivos, editada')).not.toBeNull()
  expect(button('Filtros de la vista: Inactivo')).not.toBeNull()
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('ana')
  expect(pageSize().value).toBe('25')
})

it.fails('#396 a change within a view keeps `view=` and writes only what differs', async () => {
  const { writes } = await mount({ view: 'inactive' })

  fireEvent.change(pageSize(), { target: { value: '25' } })
  expect(writes.at(-1)).toEqual({ view: 'inactive', pageSize: '25' })

  fireEvent.change(pageSize(), { target: { value: '50' } })
  expect(writes.at(-1)).toEqual({ view: 'inactive' })
})

it.fails('#396 a group of the view that the person cleared is written empty, and a reload keeps it cleared', async () => {
  const first = await mount({ view: 'inactive' })
  const panel = openFilters()
  fireEvent.click(within(panel).getByRole('checkbox', { name: /Inactivo/ }))
  fireEvent.click(within(panel).getByRole('button', { name: /^Mostrar/ }))
  const written = first.writes.at(-1) ?? {}
  expect(written).toEqual({ view: 'inactive', 'f.active': '' })
  first.unmount()

  await mount(written)

  expect(button('Filtros')).not.toBeNull()
  expect(button('Vista: Inactivos, editada')).not.toBeNull()
})

it.fails('#396 an unknown `view` is the home view, with no error', async () => {
  await mount({ view: 'nope' })

  expect(button('Vistas')).not.toBeNull()
  expect(button('Quitar la vista')).toBeNull()
  expect(screen.getAllByRole('row')).toHaveLength(7)
})

it.fails('#396 going back to the home view writes an empty URL', async () => {
  const { writes } = await mount({ view: 'inactive' })

  await chooseView('Todos los miembros')

  expect(writes.at(-1)).toEqual({})
})
