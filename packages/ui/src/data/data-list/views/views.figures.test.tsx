import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { withFigures } from '../../test-support/ui/_shared/sample.test-support'
import {
  ALL,
  button,
  checked,
  mount,
  openViews,
  VIEWS,
  viewsConfig,
} from '../../test-support/ui/_shared/sample-views.test-support'

// #396, figures and views: each figure is a view.
const open = { figuresOpen: true }
const figure = (name: RegExp) =>
  within(screen.getByRole('radiogroup', { name: 'Cifras' })).getByRole('radio', { name })
const noun = { one: 'miembro', many: 'miembros', none: 'Nada', all: ALL }
const names = async () =>
  within(await openViews())
    .getAllByRole('menuitemradio')
    .map((item) => item.textContent)

it.fails('#396 with no declared views each figure is a view: `view`, else `noun.all` with no filters, else its label', async () => {
  const figures = [
    { id: 'all', label: 'Total', set: {} },
    { id: 'active', label: 'Activos', set: { active: ['yes'] }, view: 'Miembros activos' },
    { id: 'owners', label: 'Propietarios', set: { role: ['owner'] } },
  ]

  await mount({}, { config: withFigures({ noun, figures }), ...open })

  const found = await names()
  expect(found).toHaveLength(3)
  expect(found[0]).toContain(ALL)
  expect(found[1]).toContain('Miembros activos')
  expect(found[2]).toContain('Propietarios')
})

it.fails('#396 a figure with the filters of a declared view is that view’s: choosing it picks the view and resets the rest', async () => {
  const figures = [{ id: 'off', label: 'Sin acceso', set: { active: ['no'] } }]
  const act = () => undefined
  const config = viewsConfig({
    figures,
    select: { bulk: [{ id: 'delete', label: 'Eliminar', act }] },
  })
  const { writes } = await mount(
    { q: 'ana', sort: '-joined', pageSize: '25', cols: 'name' },
    { config, ...open },
  )
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))

  fireEvent.click(figure(/Sin acceso/))

  expect(writes.at(-1)).toEqual({ view: 'inactive' })
  expect(button('Vista: Inactivos')).not.toBeNull()
  expect(checked(figure(/Sin acceso/))).toBe('true')
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
  expect(screen.queryByText('6 seleccionados')).toBeNull()
  // No view of its own besides the three declared.
  expect(await names()).toHaveLength(3)
})

it.fails('#396 a view with `fig` draws a figure with that label', async () => {
  const views = [
    { id: 'all', label: ALL, set: {} },
    { id: 'inactive', label: 'Inactivos', set: { active: ['no'] }, fig: 'De baja', value: 2 },
  ]
  const { writes } = await mount({}, { config: viewsConfig({ views }), ...open })

  fireEvent.click(figure(/De baja/))

  expect(writes.at(-1)).toEqual({ view: 'inactive' })
  expect(checked(figure(/De baja/))).toBe('true')
})

it.fails('#396 filters chosen by hand that equal a figure do not check it: its view is not the current one', async () => {
  const figures = [
    { id: 'all', label: 'Total', set: {} },
    { id: 'off', label: 'Sin acceso', set: { active: ['no'] } },
  ]

  await mount({ 'f.active': 'no' }, { config: viewsConfig({ figures, views: VIEWS }), ...open })

  expect(button('Vista: Todos los miembros, editada')).not.toBeNull()
  expect(checked(figure(/Sin acceso/))).toBe('false')
  expect(checked(figure(/Total/))).toBe('false')
})

it.fails('#396 a figure is no longer checked once the filters are not its view’s', async () => {
  const figures = [{ id: 'off', label: 'Sin acceso', set: { active: ['no'] } }]

  await mount(
    { view: 'inactive', 'f.role': 'owner' },
    { config: viewsConfig({ figures }), ...open },
  )

  expect(button('Vista: Inactivos, editada')).not.toBeNull()
  expect(checked(figure(/Sin acceso/))).toBe('false')
})

it.fails('#396 views from figures only: home is the one that matches the filters the list starts with', async () => {
  const figures = [
    { id: 'all', label: 'Total', set: {} },
    { id: 'active', label: 'Activos', set: { active: ['yes'] } },
  ]
  const config = withFigures({ noun, figures, start: { active: ['yes'] } })

  await mount({}, { config })

  // With filters of its own, home shows its name, and no ×.
  expect(button('Vista: Activos')).not.toBeNull()
  expect(button('Quitar la vista')).toBeNull()
  const items = within(await openViews()).getAllByRole('menuitemradio')
  expect(items.map(checked)).toEqual(['false', 'true'])
})
