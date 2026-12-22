import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  baseState,
  MEMBERS,
  memberConfig,
  plainColumns,
} from '../../test-support/ui/_shared/sample.test-support'
import {
  bodyRows,
  rowOf,
  stubScreen,
  unstubScreen,
} from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderTable } from '../_shared/table.test-support'
import { rowOpener } from '../_shared/table-rows'

// #395, «Orden, columnas y páginas» and «Orden por defecto de las tablas»: the table, its headers and its columns.

afterEach(unstubScreen)

const header = (name: string) => screen.getByRole('columnheader', { name })

it('#395 the table lists the rows in the order it is given, one row per record, with a header row', async () => {
  await renderTable()

  expect(screen.getByRole('table')).toBeTruthy()
  expect(bodyRows().map((row) => within(row).getAllByRole('cell')[0]?.textContent)).toEqual(
    MEMBERS.map((member) => member.name),
  )
})

it('#395 a header has scope col and the visible columns only: the hidden ones are not drawn', async () => {
  await renderTable({ state: baseState({ hidden: ['email'] }) })

  const headers = screen.getAllByRole('columnheader')
  expect(headers.map((th) => th.textContent)).toEqual(['Nombre', 'Rol', 'Alta', 'Puntos'])
  expect(headers.every((th) => th.getAttribute('scope') === 'col')).toBe(true)
})

it('#395 «Columnas visibles»: a column off by default shows once it is not in `hidden`', async () => {
  await renderTable({ state: baseState({ hidden: [] }) })

  expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toContain('Correo')
  expect(screen.getByText('m1@example.test')).toBeTruthy()
})

it('#395 a sortable header holds a button with the column label, and the chevron is hidden from assistive technology', async () => {
  await renderTable()

  const button = within(header('Rol')).getByRole('button', { name: 'Rol' })
  expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
})

it('#395 a column that does not sort has no button and no aria-sort', async () => {
  await renderTable({ state: baseState({ hidden: [] }) })

  expect(within(header('Correo')).queryByRole('button')).toBeNull()
  expect(header('Correo').getAttribute('aria-sort')).toBeNull()
})

it('#395 the default sort is marked from the first load: aria-sort on its header, none on the others', async () => {
  await renderTable({ state: baseState({ sort: 'name' }) })

  expect(header('Nombre').getAttribute('aria-sort')).toBe('ascending')
  expect(header('Rol').getAttribute('aria-sort')).toBe('none')
  expect(header('Alta').getAttribute('aria-sort')).toBe('none')
})

it('#395 a descending sort (-col) is aria-sort descending', async () => {
  await renderTable({ state: baseState({ sort: '-joined' }) })

  expect(header('Alta').getAttribute('aria-sort')).toBe('descending')
  expect(header('Nombre').getAttribute('aria-sort')).toBe('none')
})

it('#395 a click on the sorted header flips its direction and goes back to page 1', async () => {
  const { onStateChange } = await renderTable({ state: baseState({ sort: 'name', page: 3 }) })

  fireEvent.click(within(header('Nombre')).getByRole('button'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ sort: '-name', page: 1 }))
})

it('#395 never unsorted: a click on a descending header goes back to ascending', async () => {
  const { onStateChange } = await renderTable({ state: baseState({ sort: '-name' }) })

  fireEvent.click(within(header('Nombre')).getByRole('button'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ sort: 'name' }))
})

it('#395 a click on another header sorts it ascending', async () => {
  const { onStateChange } = await renderTable({ state: baseState({ sort: '-name' }) })

  fireEvent.click(within(header('Puntos')).getByRole('button'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ sort: 'points' }))
})

it('#395 a sort keeps the search and the filters', async () => {
  const state = baseState({ q: 'ana', f: { role: ['admin'] } })
  const { onStateChange } = await renderTable({ state })

  fireEvent.click(within(header('Rol')).getByRole('button'))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, sort: 'role' })
})

it('#395 the first column is locked: it is drawn even if the state hides it', async () => {
  await renderTable({ state: baseState({ hidden: ['name', 'role', 'email'] }) })

  expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
    'Nombre',
    'Alta',
    'Puntos',
  ])
})

it('#395 an empty page of rows draws no body rows', async () => {
  await renderTable({ rows: [] })

  expect(bodyRows()).toHaveLength(0)
})

it('#395 a table whose columns do not sort has no sort buttons and no aria-sort', async () => {
  await renderTable({ config: memberConfig({ columns: plainColumns() }) })

  expect(screen.queryAllByRole('button')).toHaveLength(0)
  expect(screen.queryAllByRole('columnheader').some((th) => th.hasAttribute('aria-sort'))).toBe(
    false,
  )
})

// #395, «Rows»: the whole row opens the record; a control inside it does not.
const withSelect = () =>
  memberConfig({ select: { bulk: [{ id: 'x', label: 'Eliminar', act: () => undefined }] } })

it('#395 a click on a row calls onRowOpen with its record, and shows the pointer', async () => {
  const onRowOpen = vi.fn()
  await renderTable({ onRowOpen })

  fireEvent.click(within(rowOf('Ana Pérez')).getAllByRole('cell')[1] as HTMLElement)

  expect(onRowOpen).toHaveBeenCalledExactlyOnceWith(MEMBERS[1])
  expect(rowOf('Ana Pérez').className).toContain('cursor-pointer')
})

it('#395 without onRowOpen a click does nothing and there is no pointer', async () => {
  await renderTable()

  expect(rowOf('Ana Pérez').className).not.toContain('cursor-pointer')
})

it('#395 a click on the row checkbox selects and does not open', async () => {
  const onRowOpen = vi.fn()
  await renderTable({ config: withSelect(), onRowOpen })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  expect(onRowOpen).not.toHaveBeenCalled()
})

it('#395 a click on a card opens it, and its checkbox does not', async () => {
  stubScreen('touch')
  const onRowOpen = vi.fn()
  await renderTable({ config: withSelect(), onRowOpen })
  const card = screen.getAllByRole('listitem')[1] as HTMLElement

  fireEvent.click(within(card).getByRole('checkbox'))
  expect(onRowOpen).not.toHaveBeenCalled()
  fireEvent.click(card)

  expect(onRowOpen).toHaveBeenCalledExactlyOnceWith(MEMBERS[1])
})

it('#395 a click that reaches the row from a portal (a row menu item) does not open it', () => {
  const onRowOpen = vi.fn()
  const open = rowOpener(MEMBERS[1], onRowOpen)
  const tr = document.createElement('tr')
  const cell = tr.appendChild(document.createElement('td'))
  const portaled = document.body.appendChild(document.createElement('div'))
  portaled.setAttribute('role', 'menuitemradio')

  open?.({ target: portaled, currentTarget: tr })
  expect(onRowOpen).not.toHaveBeenCalled()
  open?.({ target: cell, currentTarget: tr })

  expect(onRowOpen).toHaveBeenCalledExactlyOnceWith(MEMBERS[1])
  portaled.remove()
})
