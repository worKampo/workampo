import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { savedView } from '../../test-support/_shared/saved-views.test-support'
import { page } from '../../test-support/ui/_shared/sample.test-support'
import {
  ALL,
  button,
  mount,
  openFilters,
  press,
  VIEWS,
  viewsConfig,
} from '../../test-support/ui/_shared/sample-views.test-support'
import { snapshot } from '../../test-support/ui/_shared/saved-views.test-support'

// #396, the filters of a table with views (button, ×, panel) and its «No results».
const hollow = (element: HTMLElement) => element.querySelector('[data-from-view="true"]')
const get = (name: string) => screen.getByRole('button', { name })

it('#396 while the filters are the view’s, the button says so, with a hollow count and no ×', async () => {
  await mount({ view: 'inactive' })

  const filters = get('Filtros de la vista: Inactivo')
  expect(hollow(filters)?.textContent).toBe('1')
  expect(button('Volver a los filtros de la vista')).toBeNull()
  expect(button('Quitar filtros')).toBeNull()
})

it('#396 a view of two groups names both; with more than two names it counts them', async () => {
  const first = await mount({ view: 'admins' })
  expect(hollow(get('Filtros de la vista: Administrador, Inactivo'))?.textContent).toBe('2')
  first.unmount()

  const views = [
    ...VIEWS,
    { id: 'three', label: 'Tres', set: { role: ['owner', 'admin'], active: ['no'] } },
  ]
  await mount({ view: 'three' }, { config: viewsConfig({ views }) })

  expect(hollow(get('Filtros de la vista (3)'))?.textContent).toBe('3')
})

it('#396 changed filters fill the count, and the × brings back the view’s filters keeping the search', async () => {
  const { writes } = await mount({ view: 'inactive', q: 'ana', 'f.role': 'owner' })
  const changed = get('Filtros: Propietario, Inactivo')
  expect(changed.querySelector('[data-from-view]')).toBeNull()

  press('Volver a los filtros de la vista')

  expect(writes.at(-1)).toEqual({ view: 'inactive', q: 'ana' })
  expect(get('Filtros de la vista: Inactivo')).toBeTruthy()
})

it('#396 a cleared group of the view leaves «Filtros», with the × back to the view', async () => {
  await mount({ view: 'inactive', 'f.active': '' })

  expect(get('Filtros')).toBeTruthy()
  expect(button('Volver a los filtros de la vista')).not.toBeNull()
  expect(get('Vista: Inactivos, editada')).toBeTruthy()
})

it('#396 a single-choice group’s default is not a filter of the view', async () => {
  const views = [{ id: 'all', label: ALL, set: { period: ['30d'] } }]
  const config = viewsConfig({ manyGroups: true, views })

  await mount({}, { config })

  expect(button('Vistas')).not.toBeNull()
  expect(get('Filtros')).toBeTruthy()
})

it('#396 the panel says what the view filters, marks its options and returns the draft to them', async () => {
  const { writes } = await mount({ view: 'admins' })
  const panel = openFilters()
  expect(panel.textContent).toContain(
    'La vista «Administradores de baja» ya filtra por rol y estado.',
  )
  expect(within(panel).getAllByText('de la vista')).toHaveLength(2)

  fireEvent.click(within(panel).getByRole('checkbox', { name: /Administrador/ }))
  // Unchecked, it is no longer marked.
  expect(within(panel).getAllByText('de la vista')).toHaveLength(1)
  fireEvent.click(within(panel).getByRole('checkbox', { name: /Propietario/ }))
  fireEvent.click(within(panel).getByRole('button', { name: 'Volver a los de la vista' }))

  // The draft only: nothing is applied yet.
  expect(writes).toEqual([])
  expect(within(panel).getAllByText('de la vista')).toHaveLength(2)
  const owner = within(panel).getByRole('checkbox', { name: /Propietario/ })
  expect((owner as HTMLInputElement).checked).toBe(false)
  expect(within(panel).queryByRole('button', { name: 'Quitar filtros' })).toBeNull()
})

it('#396 with a view with no filters the panel has no note, and its button is «Quitar filtros»', async () => {
  await mount({ 'f.role': 'owner' })
  expect(button('Vista: Todos los miembros, editada')).not.toBeNull()

  const panel = openFilters()

  expect(panel.textContent).not.toContain('ya filtra por')
  expect(within(panel).queryByText('de la vista')).toBeNull()
  expect(within(panel).getByRole('button', { name: 'Quitar filtros' })).toBeTruthy()
})

const empty = { data: page({ items: [], total: 0 }) }

it('#396 no results with a search and changed filters offers «Borrar búsqueda y volver a la vista»', async () => {
  const { writes } = await mount({ view: 'inactive', q: 'zzz', 'f.role': 'owner' }, empty)

  press('Borrar búsqueda y volver a la vista')

  expect(writes.at(-1)).toEqual({ view: 'inactive' })
})

it('#396 no results with a search and changed filters on a view with none offers «Borrar búsqueda y filtros», to the view', async () => {
  const views = [...VIEWS, { id: 'every', label: 'Otra', set: {} }]
  const { writes } = await mount(
    { view: 'every', q: 'zzz', 'f.role': 'owner' },
    { ...empty, config: viewsConfig({ views }) },
  )

  press('Borrar búsqueda y filtros')

  expect(writes.at(-1)).toEqual({ view: 'every' })
})

it('#396 no results with only a search offers «Borrar búsqueda», which keeps the view', async () => {
  const { writes } = await mount({ view: 'inactive', q: 'zzz' }, empty)

  press('Borrar búsqueda')

  expect(writes.at(-1)).toEqual({ view: 'inactive' })
})

it('@id:companies-356-3 no results with another search than the one the view keeps offers to go back to it', async () => {
  const saved = snapshot({ q: 'ana' })
  const views = [...VIEWS, savedView({ id: 'mine', label: 'Mis Anas', saved })]
  const { writes } = await mount(
    { view: 'mine', q: 'zzz' },
    { ...empty, config: viewsConfig({ views }) },
  )

  press('Borrar búsqueda y volver a la vista')

  expect(writes.at(-1)).toEqual({ view: 'mine' })
})

it('#396 no results with changed filters offers «Volver a los filtros de la vista»', async () => {
  const { writes } = await mount({ view: 'inactive', 'f.role': 'owner' }, empty)
  // Besides the × of the filters button.
  const offers = screen.getAllByRole('button', { name: 'Volver a los filtros de la vista' })
  expect(offers).toHaveLength(2)

  fireEvent.click(offers[1] as HTMLElement)

  expect(writes.at(-1)).toEqual({ view: 'inactive' })
})

it('#396 no results on an untouched view that is not home offers «Ver «{home}»», which goes home', async () => {
  const { writes } = await mount({ view: 'inactive' }, empty)

  press(`Ver «${ALL}»`)

  expect(writes.at(-1)).toEqual({})
})
