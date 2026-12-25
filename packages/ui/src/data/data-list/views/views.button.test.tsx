import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import {
  openMenu,
  tooltipOf,
  unstubScreen,
} from '../../test-support/ui/_shared/sample-screen.test-support'
import {
  ALL,
  button,
  checked,
  chooseView,
  mount,
  openViews,
  press,
  VIEWS,
  viewsConfig,
} from '../../test-support/ui/_shared/sample-views.test-support'

afterEach(unstubScreen)

// #396, the views button: compact or with the name, the edited dot, the × and its menu.
const dot = (element: HTMLElement) => element.querySelector('[data-view-dot]')
const named = (name: string) => screen.getByRole('button', { name: `Vista: ${name}` })

it('#396 at home the button is only its icon, named «Vistas», after the filters and before «…»', async () => {
  await mount()

  const views = screen.getByRole('button', { name: 'Vistas' })
  expect(views.textContent).toBe('')
  expect(views.getAttribute('aria-haspopup')).toBe('menu')
  const follows = Node.DOCUMENT_POSITION_FOLLOWING
  const filters = screen.getByRole('button', { name: 'Filtros' })
  expect(filters.compareDocumentPosition(views) & follows).toBeTruthy()
  const menu = screen.getByRole('button', { name: 'Opciones de la tabla' })
  expect(views.compareDocumentPosition(menu) & follows).toBeTruthy()
  expect(button('Quitar la vista')).toBeNull()
  expect(await tooltipOf(views)).toBe('Vistas')
}, 15_000)

it('#396 the focus that comes back when the menu closes brings no tooltip over the table; the next one does', async () => {
  await mount()
  const menu = await openViews()

  fireEvent.keyDown(menu, { key: 'Escape' })

  const views = screen.getByRole('button', { name: 'Vistas' })
  await waitFor(() => expect(document.activeElement).toBe(views))
  expect(screen.queryByRole('tooltip')).toBeNull()
  act(() => views.blur())
  expect(await tooltipOf(views)).toBe('Vistas')
}, 15_000)

it('#396 the menu lists the views under «Predefinidas», the current one checked, with its own `value` as count', async () => {
  await mount()

  const menu = await openViews()

  const group = within(menu).getByRole('group', { name: 'Predefinidas' })
  const items = within(group).getAllByRole('menuitemradio')
  expect(items.map(checked)).toEqual(['true', 'false', 'false'])
  expect(items[0]?.textContent).toContain(ALL)
  // `value` before what `counts` says (2).
  expect(items[1]?.textContent).toContain('Inactivos')
  expect(items[1]?.textContent).toContain('9')
  expect(within(menu).queryByRole('menuitem', { name: 'Restablecer vista' })).toBeNull()
})

it('#396 a main table with no views but `noun.all` has one view, named so', async () => {
  await mount({}, { config: viewsConfig({ views: undefined }) })

  const menu = await openViews()

  const items = within(menu).getAllByRole('menuitemradio')
  expect(items).toHaveLength(1)
  expect(items[0]?.textContent).toContain(ALL)
  expect(checked(items[0] as HTMLElement)).toBe('true')
})

it('#396 a secondary table, `viewsOn: false` and a table with neither views, figures nor `noun.all` have no button; `viewsOn: true` gives a secondary one its button', async () => {
  const search = { q: 'ana' }
  const none = () => screen.queryByRole('button', { name: /^Vistas?(:|$)/ })
  const secondary = await mount(search, { config: viewsConfig({ main: false }) })
  expect(none()).toBeNull()
  secondary.unmount()
  for (const config of [
    viewsConfig({ viewsOn: false }),
    viewsConfig({ views: undefined, noun: { one: 'miembro', many: 'miembros', none: 'Nada' } }),
  ]) {
    const view = await mount(search, { config })
    expect(none()).toBeNull()
    // There «Restablecer tabla» stays in «…», as before.
    await openMenu('Opciones de la tabla')
    expect(screen.getByRole('menuitem', { name: 'Restablecer tabla' })).toBeTruthy()
    view.unmount()
  }

  await mount({}, { config: viewsConfig({ main: false, viewsOn: true }) })

  expect(button('Vistas')).not.toBeNull()
})

it('#396 choosing a view resets search, sort, columns and page size to the table’s and takes its filters', async () => {
  const { writes } = await mount({
    q: 'ana',
    sort: '-joined',
    pageSize: '25',
    cols: 'name,role',
    'f.role': 'owner',
  })

  await chooseView('Inactivos')

  expect(writes.at(-1)).toEqual({ view: 'inactive' })
  expect(named('Inactivos').textContent).toContain('Inactivos')
  expect(dot(named('Inactivos'))).toBeNull()
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
  expect(button('Quitar la vista')).not.toBeNull()
})

it('#396 choosing a view clears the selection', async () => {
  const act = () => undefined
  await mount(
    {},
    { config: viewsConfig({ select: { bulk: [{ id: 'delete', label: 'Eliminar', act }] } }) },
  )
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))
  expect(screen.getByText('6 seleccionados')).toBeTruthy()

  await chooseView('Inactivos')

  expect(screen.queryByText('6 seleccionados')).toBeNull()
})

it('#396 «Quitar la vista» goes home with everything at its default and clears the selection', async () => {
  const act = () => undefined
  const { writes } = await mount(
    { view: 'inactive', q: 'ana', sort: '-joined', pageSize: '25', cols: 'name' },
    { config: viewsConfig({ select: { bulk: [{ id: 'delete', label: 'Eliminar', act }] } }) },
  )
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))

  press('Quitar la vista')

  expect(writes.at(-1)).toEqual({})
  expect(button('Vistas')).not.toBeNull()
  expect(button('Quitar la vista')).toBeNull()
  expect(screen.queryByText('6 seleccionados')).toBeNull()
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
})

it('#396 a search alone keeps the button at home compact, with no dot and no ×', async () => {
  await mount({ q: 'ana' })

  const views = screen.getByRole('button', { name: 'Vistas' })
  expect(views.textContent).toBe('')
  expect(dot(views)).toBeNull()
  expect(button('Quitar la vista')).toBeNull()
})

it('#396 a changed sort on the home view shows its name, edited, with the dot and its tooltip, and no ×', async () => {
  await mount()

  fireEvent.click(within(screen.getByRole('columnheader', { name: 'Rol' })).getByRole('button'))

  const views = named(`${ALL}, editada`)
  expect(views.textContent).toContain(ALL)
  expect(dot(views)).not.toBeNull()
  expect(button('Quitar la vista')).toBeNull()
  expect(await tooltipOf(views)).toBe(`${ALL} · Editada: hay cambios sin guardar`)
}, 15_000)

it('#396 a changed page size marks the view as edited', async () => {
  await mount({ view: 'inactive' })
  expect(dot(named('Inactivos'))).toBeNull()

  fireEvent.change(screen.getByRole('combobox', { name: 'Filas por página' }), {
    target: { value: '25' },
  })

  expect(dot(named('Inactivos, editada'))).not.toBeNull()
})

it('#396 a hidden column marks the view as edited', async () => {
  await mount({ view: 'inactive' })
  await openMenu('Opciones de la tabla')
  fireEvent.keyDown(await screen.findByRole('menuitem', { name: 'Columnas visibles' }), {
    key: 'ArrowRight',
  })

  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Puntos' }))

  // The menu may still be open over the toolbar.
  const edited = { name: 'Vista: Inactivos, editada', hidden: true }
  expect(await screen.findByRole('button', edited)).toBeTruthy()
})

it('#396 changing the page does not mark the view as edited', async () => {
  const { writes } = await mount({ view: 'inactive' })

  press('Página 2')

  expect(writes.at(-1)).toMatchObject({ view: 'inactive' })
  expect(dot(named('Inactivos'))).toBeNull()
})

it('#396 «Restablecer vista» is there only when edited, and brings the view back as defined', async () => {
  const { writes } = await mount({ view: 'inactive', q: 'ana', sort: '-joined', 'f.role': 'owner' })
  const menu = await openViews()

  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Restablecer vista' }))

  expect(writes.at(-1)).toEqual({ view: 'inactive' })
  expect(named('Inactivos')).toBeTruthy()
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
  expect(
    within(await openViews()).queryByRole('menuitem', { name: 'Restablecer vista' }),
  ).toBeNull()
})

it('#396 on a table with views «…» never offers «Restablecer tabla»', async () => {
  await mount({ q: 'ana', sort: '-joined' })

  await openMenu('Opciones de la tabla')

  expect(screen.getByRole('menuitem', { name: 'Columnas visibles' })).toBeTruthy()
  expect(screen.queryByRole('menuitem', { name: 'Restablecer tabla' })).toBeNull()
})

it('#396 with nothing else to offer, «…» is not drawn, even with changes', async () => {
  await mount({ q: 'ana' }, { config: viewsConfig({ menu: ['reset'] }) })

  expect(button('Vistas')).not.toBeNull()
  expect(button('Opciones de la tabla')).toBeNull()
})

it('#396 the home view is `startView`: with filters of its own it shows its name, with no ×', async () => {
  const { writes } = await mount({}, { config: viewsConfig({ startView: 'inactive' }) })

  expect(named('Inactivos')).toBeTruthy()
  expect(button('Quitar la vista')).toBeNull()

  await chooseView(ALL)

  expect(writes.at(-1)).toEqual({ view: 'all' })
  press('Quitar la vista')
  expect(writes.at(-1)).toEqual({})
})

it('#396 a view’s name keeps its unicode characters', async () => {
  const label = 'Pañol «Ñandú» 漢字'
  const views = [...VIEWS, { id: 'u', label, set: { active: ['yes'] } }]
  await mount({ view: 'u' }, { config: viewsConfig({ views }) })

  expect(named(label).textContent).toContain(label)
})
