import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import {
  baseState,
  memberConfig,
  page,
  plainColumns,
  withFigures,
} from './test-support/ui/sample.test-support'
import { unstubScreen } from './test-support/ui/sample-screen.test-support'
import { renderList } from './toolbar/harness.test-support'

afterEach(unstubScreen)

// #395, the root: figures → toolbar → bulk bar → table or cards → no results → pager, one block 8 px apart; every
// change of the person goes out as the next `ListState`.
const header = (name: string) => screen.getByRole('columnheader', { name })
const BIG = page({ total: 120 })

it.fails('#395 the block runs: toolbar, then the table, then the pager, in one container 8 px apart', async () => {
  const { container } = await renderList({ data: BIG, state: baseState({ pageSize: 25 }) })

  const search = screen.getByRole('searchbox')
  const table = screen.getByRole('table')
  const pager = screen.getByRole('navigation', { name: 'Paginación' })
  const follows = (a: Element, b: Element) =>
    Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
  expect(follows(search, table)).toBe(true)
  expect(follows(table, pager)).toBe(true)
  expect(
    [...container.querySelectorAll('.gap-2')].some(
      (block) => block.contains(table) && block.contains(pager),
    ),
  ).toBe(true)
})

it.fails("#395 the table shows the page's rows and the pager the server's total, not the rows drawn", async () => {
  await renderList({ data: BIG, state: baseState({ pageSize: 25 }) })

  expect(screen.getAllByRole('row')).toHaveLength(1 + 6)
  expect(screen.getByText('1–25 de 120')).toBeTruthy()
})

it.fails('#395 the default sort is marked from the first load', async () => {
  await renderList()

  expect(header('Nombre').getAttribute('aria-sort')).toBe('ascending')
})

it.fails('#395 typing in the search sets `q` and goes to page 1', async () => {
  const { onStateChange } = await renderList({ state: baseState({ page: 3 }) })

  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar miembro' }), {
    target: { value: 'ana' },
  })

  await waitFor(() =>
    expect(onStateChange).toHaveBeenLastCalledWith(baseState({ q: 'ana', page: 1 })),
  )
})

it.fails('#395 a click on a header sorts, descending on the second click, never unsorted', async () => {
  const { onStateChange } = await renderList()

  fireEvent.click(within(header('Nombre')).getByRole('button'))
  fireEvent.click(within(header('Nombre')).getByRole('button'))

  expect(onStateChange.mock.calls.map(([next]) => next.sort)).toEqual(['-name', 'name'])
  expect(header('Nombre').getAttribute('aria-sort')).toBe('ascending')
})

it.fails('#395 applying the filters panel sets `f` from page 1, and the button then names them', async () => {
  const { onStateChange } = await renderList({ state: baseState({ page: 2 }) })
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  const panel = screen.getByRole('dialog', { name: 'Filtros' })

  fireEvent.click(within(panel).getByRole('checkbox', { name: /Miembro/ }))
  fireEvent.click(within(panel).getByRole('checkbox', { name: /Activo/ }))
  fireEvent.click(within(panel).getByRole('button', { name: /^Mostrar/ }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(
    baseState({ page: 1, f: { role: ['member'], active: ['yes'] } }),
  )
  expect(screen.getByRole('button', { name: 'Filtros: Miembro, Activo' })).toBeTruthy()
})

it.fails("#395 «Mostrar N» in the panel asks the page for the draft's total through `draftTotal`", async () => {
  await renderList({ draftTotal: (f) => (f.role ? 3 : 6) })
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  const panel = screen.getByRole('dialog', { name: 'Filtros' })

  fireEvent.click(within(panel).getByRole('checkbox', { name: /Miembro/ }))

  expect(within(panel).getByRole('button', { name: 'Mostrar 3' })).toBeTruthy()
})

it.fails('#395 a new page size resets the page', async () => {
  const { onStateChange } = await renderList({
    data: BIG,
    state: baseState({ pageSize: 25, page: 3 }),
  })

  fireEvent.change(screen.getByRole('combobox', { name: 'Filas por página' }), {
    target: { value: '50' },
  })

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ pageSize: 50, page: 1 }))
})

it.fails('#395 a page click sets the page and keeps all else', async () => {
  const state = baseState({ pageSize: 25, q: 'a', f: { role: ['admin'] } })
  const { onStateChange } = await renderList({ data: BIG, state })

  fireEvent.click(screen.getByRole('button', { name: 'Página 2' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, page: 2 })
})

it.fails('#395 hiding a column in the menu redraws the table without it', async () => {
  await renderList({ state: baseState({ hidden: [] }) })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Opciones de la tabla' }), { key: 'Enter' })
  fireEvent.keyDown(await screen.findByRole('menuitem', { name: 'Columnas visibles' }), {
    key: 'ArrowRight',
  })

  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Puntos' }))

  expect(screen.queryByRole('columnheader', { name: 'Puntos' })).toBeNull()
})

it.fails('#395 no results: the table gives way to «Sin resultados» with its button, and the pager is gone', async () => {
  const { onStateChange } = await renderList({
    data: page({ items: [], total: 0 }),
    state: baseState({ q: 'zzz' }),
  })

  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByRole('navigation', { name: 'Paginación' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Borrar búsqueda' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState())
})

it.fails('#395 no results with filters says «Borrar filtros»', async () => {
  await renderList({
    data: page({ items: [], total: 0 }),
    state: baseState({ f: { role: ['owner'] } }),
  })

  expect(screen.getByRole('button', { name: 'Borrar filtros' })).toBeTruthy()
})

it.fails('#395 while the first page has not arrived (`data` undefined) the toolbar is there and no empty state is shown', async () => {
  await renderList({ data: undefined })

  expect(screen.getByRole('searchbox')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Ningún miembro coincide' })).toBeNull()
})

it.fails("#395 a short list (a drawer's) turns the parts off with no other markup: no search, filters, menu or pager", async () => {
  await renderList({
    config: memberConfig({
      main: false,
      limit: 5,
      search: undefined,
      filters: undefined,
      pager: false,
      columns: plainColumns(),
    }),
  })

  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Filtros' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Opciones de la tabla' })).toBeNull()
  expect(screen.queryByRole('navigation')).toBeNull()
  expect(screen.getAllByRole('row')).toHaveLength(7)
})

it.fails('#395 a list with `pager: false` has no pager even with many rows', async () => {
  await renderList({ data: BIG, config: memberConfig({ pager: false }) })

  expect(screen.queryByRole('navigation', { name: 'Paginación' })).toBeNull()
})

it.fails('#395 a list that opens with `start` filters shows them as the state says (the page owns the start)', async () => {
  await renderList({
    config: withFigures({ start: { active: ['yes'] } }),
    state: baseState({ f: { active: ['yes'] } }),
    figuresOpen: true,
  })

  expect(screen.getByRole('button', { name: 'Filtros: Activo' })).toBeTruthy()
  expect(
    within(screen.getByRole('radiogroup', { name: 'Cifras' }))
      .getByRole('radio', { name: /Activos/ })
      .getAttribute('aria-checked'),
  ).toBe('true')
})
